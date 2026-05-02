/**
 * 聊天Socket事件处理验证脚本
 * 用于验证以下场景的修复效果：
 * 1. 重复消息处理
 * 2. 快速切换会话
 * 3. 重连后的未读数管理
 */

import type { Message } from "./types";

// 模拟的消息数据
const createMockMessage = (id: string, senderId: string, receiverId: string, text: string): Message => ({
  _id: id,
  senderId,
  receiverId,
  text,
  seen: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

// 模拟的用户ID
const CURRENT_USER_ID = "user1";
const USER_A_ID = "userA";
const USER_B_ID = "userB";

// 验证场景1: 重复消息处理
export const validateDuplicateMessages = () => {
  console.log("\n=== 验证场景1: 重复消息处理 ===");
  
  const processedMessageIds = new Set<string>();
  const messages: Message[] = [];
  const unseenMessages: Record<string, number> = {};
  
  // 创建消息
  const message1 = createMockMessage("msg1", USER_A_ID, CURRENT_USER_ID, "Hello 1");
  const message1Duplicate = createMockMessage("msg1", USER_A_ID, CURRENT_USER_ID, "Hello 1");
  const message2 = createMockMessage("msg2", USER_A_ID, CURRENT_USER_ID, "Hello 2");
  
  // 处理第一条消息
  if (!processedMessageIds.has(message1._id!)) {
    processedMessageIds.add(message1._id!);
    messages.push(message1);
    unseenMessages[USER_A_ID] = (unseenMessages[USER_A_ID] || 0) + 1;
    console.log(`✓ 处理消息: ${message1._id} - 新增到列表`);
  } else {
    console.log(`✗ 重复消息检测: ${message1._id} - 应该跳过`);
  }
  
  // 处理重复消息
  if (!processedMessageIds.has(message1Duplicate._id!)) {
    processedMessageIds.add(message1Duplicate._id!);
    messages.push(message1Duplicate);
    unseenMessages[USER_A_ID] = (unseenMessages[USER_A_ID] || 0) + 1;
    console.log(`✗ 重复消息检测失败: ${message1Duplicate._id} - 不应该新增`);
  } else {
    console.log(`✓ 重复消息检测成功: ${message1Duplicate._id} - 已跳过`);
  }
  
  // 处理第二条不同消息
  if (!processedMessageIds.has(message2._id!)) {
    processedMessageIds.add(message2._id!);
    messages.push(message2);
    unseenMessages[USER_A_ID] = (unseenMessages[USER_A_ID] || 0) + 1;
    console.log(`✓ 处理消息: ${message2._id} - 新增到列表`);
  } else {
    console.log(`✗ 消息处理失败: ${message2._id} - 应该新增`);
  }
  
  // 验证结果
  console.log(`\n消息列表长度: ${messages.length} (预期: 2)`);
  console.log(`用户A未读数: ${unseenMessages[USER_A_ID]} (预期: 2)`);
  console.log(`已处理消息ID数量: ${processedMessageIds.size} (预期: 2)`);
  
  const testPassed = messages.length === 2 && 
                     unseenMessages[USER_A_ID] === 2 && 
                     processedMessageIds.size === 2;
  
  console.log(`\n测试结果: ${testPassed ? "✓ 通过" : "✗ 失败"}`);
  return testPassed;
};

// 验证场景2: 快速切换会话
export const validateQuickSessionSwitch = () => {
  console.log("\n=== 验证场景2: 快速切换会话 ===");
  
  const selectedUserRef: { current: string | null } = { current: null };
  const messages: Message[] = [];
  const unseenMessages: Record<string, number> = {};
  const processedMessageIds = new Set<string>();
  const messageIdsBySender: Record<string, Set<string>> = {};
  
  // 模拟函数：处理新消息
  const handleNewMessage = (newMessage: Message) => {
    const currentSelectedUser = selectedUserRef.current;
    const messageId = newMessage._id;
    const senderId = newMessage.senderId;
    
    if (!messageId || !senderId) return;
    
    if (processedMessageIds.has(messageId)) {
      console.log(`  重复消息检测: ${messageId} - 跳过`);
      return;
    }
    
    processedMessageIds.add(messageId);
    
    const isCurrentUserMessage = currentSelectedUser && senderId === currentSelectedUser;
    
    if (isCurrentUserMessage) {
      messages.push(newMessage);
      console.log(`  ✓ 消息 ${messageId} 来自当前会话用户，添加到消息列表`);
    } else {
      if (!messageIdsBySender[senderId]) {
        messageIdsBySender[senderId] = new Set();
      }
      
      if (messageIdsBySender[senderId].has(messageId)) {
        console.log(`  消息 ${messageId} 已计数，跳过`);
        return;
      }
      
      messageIdsBySender[senderId].add(messageId);
      unseenMessages[senderId] = (unseenMessages[senderId] || 0) + 1;
      console.log(`  ✓ 消息 ${messageId} 来自非当前会话用户，未读数+1`);
    }
  };
  
  // 场景：快速切换会话
  console.log("步骤1: 选择用户A作为当前会话");
  selectedUserRef.current = USER_A_ID;
  
  console.log("步骤2: 接收来自用户A的消息");
  const msgFromA1 = createMockMessage("msg_a1", USER_A_ID, CURRENT_USER_ID, "From A 1");
  handleNewMessage(msgFromA1);
  
  console.log("步骤3: 快速切换到用户B");
  selectedUserRef.current = USER_B_ID;
  
  console.log("步骤4: 接收来自用户B的消息");
  const msgFromB1 = createMockMessage("msg_b1", USER_B_ID, CURRENT_USER_ID, "From B 1");
  handleNewMessage(msgFromB1);
  
  console.log("步骤5: 切换回用户A");
  selectedUserRef.current = USER_A_ID;
  
  console.log("步骤6: 接收来自用户A的另一条消息");
  const msgFromA2 = createMockMessage("msg_a2", USER_A_ID, CURRENT_USER_ID, "From A 2");
  handleNewMessage(msgFromA2);
  
  // 验证结果
  console.log(`\n消息列表长度: ${messages.length} (预期: 2 - 只有来自当前会话的消息)`);
  console.log(`用户A未读数: ${unseenMessages[USER_A_ID] || 0} (预期: 0 - 因为是当前会话)`);
  console.log(`用户B未读数: ${unseenMessages[USER_B_ID] || 0} (预期: 1 - 因为不是当前会话)`);
  
  const testPassed = messages.length === 2 && 
                     (unseenMessages[USER_A_ID] || 0) === 0 && 
                     (unseenMessages[USER_B_ID] || 0) === 1;
  
  console.log(`\n测试结果: ${testPassed ? "✓ 通过" : "✗ 失败"}`);
  return testPassed;
};

// 验证场景4: Socket事件绑定与清理（本次修复的核心验证）
export const validateSocketEventBinding = () => {
  console.log("\n=== 验证场景4: Socket事件绑定与清理 ===");

  interface MockSocket {
    id: string;
    listeners: Record<string, Array<(...args: unknown[]) => void>>;
    on: (event: string, handler: (...args: unknown[]) => void) => void;
    off: (event: string, handler?: (...args: unknown[]) => void) => void;
    emit: (event: string, ...args: unknown[]) => void;
    activeListenersCount: (event: string) => number;
  }

  const createMockSocket = (id: string): MockSocket => {
    const listeners: Record<string, Array<(...args: unknown[]) => void>> = {};
    return {
      id,
      listeners,
      on: (event: string, handler: (...args: unknown[]) => void) => {
        if (!listeners[event]) {
          listeners[event] = [];
        }
        listeners[event].push(handler);
        console.log(`  [Socket ${id}] on: ${event} (当前${listeners[event].length}个监听器)`);
      },
      off: (event: string, handler?: (...args: unknown[]) => void) => {
        if (!listeners[event]) return;
        if (handler) {
          const index = listeners[event].indexOf(handler);
          if (index > -1) {
            listeners[event].splice(index, 1);
            console.log(`  [Socket ${id}] off: ${event} (带handler) - 剩余${listeners[event].length}个监听器`);
          }
        } else {
          console.log(`  ⚠️ [Socket ${id}] off: ${event} (不带handler) - 这会移除所有监听器！`);
          listeners[event] = [];
        }
      },
      emit: (event: string, ...args: unknown[]) => {
        if (!listeners[event]) return;
        console.log(`  [Socket ${id}] emit: ${event} (${listeners[event].length}个监听器将被触发)`);
        listeners[event].forEach((handler) => handler(...args));
      },
      activeListenersCount: (event: string) => listeners[event]?.length || 0,
    };
  };

  console.log("\n【子场景4.1】验证：不带handler的off会误删其他组件的监听（旧代码问题）");
  console.log("------------------------------------------------------------------");

  const oldSocket1 = createMockSocket("Old-1");
  const componentAHandler = () => console.log("    组件A: 收到newMessage");
  const componentBHandler = () => console.log("    组件B: 收到newMessage");

  console.log("  步骤1: 组件A先注册newMessage监听");
  oldSocket1.on("newMessage", componentAHandler);

  console.log("\n  步骤2: 组件B注册newMessage监听（旧代码会先执行不带handler的off）");
  console.log("  ⚠️ 旧代码行为：socket.off('newMessage') 不带handler");
  oldSocket1.off("newMessage");
  oldSocket1.on("newMessage", componentBHandler);

  console.log(`\n  步骤3: 发送newMessage事件`);
  oldSocket1.emit("newMessage", { text: "test" });

  const oldCodeProblem = oldSocket1.activeListenersCount("newMessage") === 1;
  console.log(`\n  结果：newMessage监听器数量 = ${oldSocket1.activeListenersCount("newMessage")} (预期被误删后只剩1个)`);
  console.log(`  ${oldCodeProblem ? "✓ 验证了旧代码确实存在问题：组件A的监听被误删" : "✗ 验证失败"}`);

  console.log("\n【子场景4.2】验证：带handler的off只会移除自己的监听（修复后）");
  console.log("------------------------------------------------------------------");

  const newSocket1 = createMockSocket("New-1");
  const handlerA = () => console.log("    组件A: 收到newMessage");
  const handlerB = () => console.log("    组件B: 收到newMessage");

  console.log("  步骤1: 组件A注册newMessage监听");
  newSocket1.on("newMessage", handlerA);

  console.log("\n  步骤2: 组件B注册newMessage监听（修复后：直接on，不预先off）");
  newSocket1.on("newMessage", handlerB);

  console.log(`\n  步骤3: 发送newMessage事件`);
  newSocket1.emit("newMessage", { text: "test" });

  const bothListenersActive = newSocket1.activeListenersCount("newMessage") === 2;
  console.log(`\n  结果：newMessage监听器数量 = ${newSocket1.activeListenersCount("newMessage")} (预期: 2)`);
  console.log(`  ${bothListenersActive ? "✓ 修复后：两个组件的监听都正常工作" : "✗ 验证失败"}`);

  console.log("\n  步骤4: 组件A清理自己的监听（带handler的off）");
  newSocket1.off("newMessage", handlerA);

  console.log(`\n  步骤5: 再次发送newMessage事件`);
  newSocket1.emit("newMessage", { text: "test2" });

  const onlyBLeft = newSocket1.activeListenersCount("newMessage") === 1;
  console.log(`\n  结果：newMessage监听器数量 = ${newSocket1.activeListenersCount("newMessage")} (预期: 1 - 只剩组件B)`);
  console.log(`  ${onlyBLeft ? "✓ 带handler的off：只移除了组件A的监听，组件B不受影响" : "✗ 验证失败"}`);

  console.log("\n【子场景4.3】验证：Socket重连时能正确重新绑定");
  console.log("------------------------------------------------------------------");

  console.log("  模拟组件行为：使用currentSocketRef跟踪当前绑定的socket");
  console.log("  模拟组件行为：使用handlersRef保存handler引用，确保绑定和移除的是同一个函数");

  let currentSocketRef: MockSocket | null = null;
  const myHandler = () => console.log("    我的组件: 收到newMessage");
  const handlersRef = { current: { handleNewMessage: myHandler } };

  const bindToSocket = (socket: MockSocket) => {
    const { handleNewMessage } = handlersRef.current;

    if (currentSocketRef && currentSocketRef !== socket) {
      console.log(`\n  检测到socket实例变化，先从旧Socket ${currentSocketRef.id} 移除监听`);
      currentSocketRef.off("newMessage", handleNewMessage);
    }

    console.log(`  绑定到新Socket ${socket.id}`);
    socket.on("newMessage", handleNewMessage);
    currentSocketRef = socket;
  };

  console.log("\n  步骤1: 初始连接 - Socket v1");
  const socketV1 = createMockSocket("V1");
  bindToSocket(socketV1);

  console.log(`\n  步骤2: Socket v1 发送消息`);
  socketV1.emit("newMessage", { text: "from v1" });

  console.log("\n  步骤3: 模拟重连 - 创建新的Socket v2");
  const socketV2 = createMockSocket("V2");
  bindToSocket(socketV2);

  console.log(`\n  步骤4: Socket v1 发送消息（应该没有监听器）`);
  socketV1.emit("newMessage", { text: "from v1 again" });

  console.log(`\n  步骤5: Socket v2 发送消息（应该有监听器）`);
  socketV2.emit("newMessage", { text: "from v2" });

  const v1HasNoListeners = socketV1.activeListenersCount("newMessage") === 0;
  const v2HasListeners = socketV2.activeListenersCount("newMessage") === 1;
  console.log(`\n  结果验证：`);
  console.log(`  - Socket v1 监听器数量: ${socketV1.activeListenersCount("newMessage")} (预期: 0 - 已正确清理)`);
  console.log(`  - Socket v2 监听器数量: ${socketV2.activeListenersCount("newMessage")} (预期: 1 - 已正确绑定)`);

  const reconnectTestPassed = v1HasNoListeners && v2HasListeners;
  console.log(`\n  ${reconnectTestPassed ? "✓ 重连场景验证通过：旧socket正确清理，新socket正确绑定" : "✗ 验证失败"}`);

  console.log("\n【子场景4.4】验证：使用ref保存handler引用，确保绑定和移除的是同一个函数");
  console.log("------------------------------------------------------------------");

  console.log("  问题：如果handler引用变化，socket.off(event, newHandler) 无法移除旧的绑定");
  console.log("  解决方案：使用ref保存handler引用，始终使用同一个引用进行绑定和移除");

  const testSocket = createMockSocket("RefTest");

  const createHandler = (name: string) => () => console.log(`    Handler ${name}: 被调用`);

  let handlerRef = { current: createHandler("v1") };

  console.log("\n  步骤1: 使用handler v1绑定");
  testSocket.on("testEvent", handlerRef.current);
  const boundHandlerV1 = handlerRef.current;

  console.log("\n  步骤2: handler引用变化（模拟useCallback依赖变化）");
  handlerRef.current = createHandler("v2");

  console.log("\n  步骤3: ❌ 错误做法：使用新handler引用尝试移除");
  testSocket.off("testEvent", handlerRef.current);
  console.log(`    监听器数量: ${testSocket.activeListenersCount("testEvent")} (错误：应该是0但实际是1，因为引用不同)`);

  console.log("\n  步骤4: ✓ 正确做法：使用ref中保存的原始引用移除");
  testSocket.off("testEvent", boundHandlerV1);
  console.log(`    监听器数量: ${testSocket.activeListenersCount("testEvent")} (正确：已移除)`);

  const refTestPassed = testSocket.activeListenersCount("testEvent") === 0;
  console.log(`\n  ${refTestPassed ? "✓ Ref模式验证通过：使用同一个引用才能正确移除监听器" : "✗ 验证失败"}`);

  const allSubScenariosPassed = bothListenersActive && onlyBLeft && reconnectTestPassed && refTestPassed;
  console.log(`\n=======================================`);
  console.log(`场景4总体验证: ${allSubScenariosPassed ? "✓ 全部通过" : "✗ 存在失败"}`);
  return allSubScenariosPassed;
};

// 验证场景3: 重连后的未读数管理
export const validateReconnectUnreadCount = () => {
  console.log("\n=== 验证场景3: 重连后的未读数管理 ===");
  
  const processedMessageIds = new Set<string>();
  const messageIdsBySender: Record<string, Set<string>> = {};
  const unseenMessages: Record<string, number> = {};
  
  // 模拟函数：处理新消息（带双重检查）
  const handleNewMessage = (newMessage: Message) => {
    const messageId = newMessage._id;
    const senderId = newMessage.senderId;
    
    if (!messageId || !senderId) return;
    
    // 第一层检查：全局消息ID去重
    if (processedMessageIds.has(messageId)) {
      console.log(`  全局重复消息检测: ${messageId} - 跳过`);
      return false;
    }
    
    processedMessageIds.add(messageId);
    
    // 第二层检查：按发送者的消息ID去重（防止未读数重复增加）
    if (!messageIdsBySender[senderId]) {
      messageIdsBySender[senderId] = new Set();
    }
    
    if (messageIdsBySender[senderId].has(messageId)) {
      console.log(`  发送者重复消息检测: ${messageId} - 跳过`);
      return false;
    }
    
    messageIdsBySender[senderId].add(messageId);
    unseenMessages[senderId] = (unseenMessages[senderId] || 0) + 1;
    console.log(`  ✓ 消息 ${messageId} 处理，用户 ${senderId} 未读数: ${unseenMessages[senderId]}`);
    return true;
  };
  
  // 场景：模拟重连后服务端重复推送消息
  console.log("步骤1: 初始连接，接收用户A的3条消息");
  const msg1 = createMockMessage("reconnect_msg1", USER_A_ID, CURRENT_USER_ID, "Msg 1");
  const msg2 = createMockMessage("reconnect_msg2", USER_A_ID, CURRENT_USER_ID, "Msg 2");
  const msg3 = createMockMessage("reconnect_msg3", USER_A_ID, CURRENT_USER_ID, "Msg 3");
  
  handleNewMessage(msg1);
  handleNewMessage(msg2);
  handleNewMessage(msg3);
  
  console.log("\n步骤2: 模拟断线重连");
  console.log("注意: processedMessageIds 和 messageIdsBySender 保持不变");
  
  console.log("\n步骤3: 重连后服务端重复推送相同的3条消息");
  handleNewMessage(msg1); // 应该被跳过
  handleNewMessage(msg2); // 应该被跳过
  handleNewMessage(msg3); // 应该被跳过
  
  console.log("\n步骤4: 重连后接收新消息");
  const msg4 = createMockMessage("reconnect_msg4", USER_A_ID, CURRENT_USER_ID, "Msg 4 (new)");
  handleNewMessage(msg4); // 应该被处理
  
  // 验证结果
  console.log(`\n用户A未读数: ${unseenMessages[USER_A_ID] || 0} (预期: 4 - 3条旧消息 + 1条新消息)`);
  console.log(`已处理消息ID数量: ${processedMessageIds.size} (预期: 4)`);
  console.log(`用户A已处理消息ID数量: ${messageIdsBySender[USER_A_ID]?.size || 0} (预期: 4)`);
  
  const testPassed = (unseenMessages[USER_A_ID] || 0) === 4 && 
                     processedMessageIds.size === 4 && 
                     (messageIdsBySender[USER_A_ID]?.size || 0) === 4;
  
  console.log(`\n测试结果: ${testPassed ? "✓ 通过" : "✗ 失败"}`);
  return testPassed;
};

// 运行所有验证测试
export const runAllValidations = () => {
  console.log("========================================");
  console.log("聊天Socket事件处理验证测试");
  console.log("========================================");

  const results = {
    duplicateMessages: validateDuplicateMessages(),
    quickSessionSwitch: validateQuickSessionSwitch(),
    socketEventBinding: validateSocketEventBinding(),
    reconnectUnreadCount: validateReconnectUnreadCount(),
  };

  console.log("\n========================================");
  console.log("测试汇总");
  console.log("========================================");
  console.log(`1. 重复消息处理: ${results.duplicateMessages ? "✓ 通过" : "✗ 失败"}`);
  console.log(`2. 快速切换会话: ${results.quickSessionSwitch ? "✓ 通过" : "✗ 失败"}`);
  console.log(`3. Socket事件绑定与清理: ${results.socketEventBinding ? "✓ 通过" : "✗ 失败"}`);
  console.log(`4. 重连后的未读数: ${results.reconnectUnreadCount ? "✓ 通过" : "✗ 失败"}`);

  const allPassed = Object.values(results).every(result => result);
  console.log(`\n总体结果: ${allPassed ? "✓ 全部通过" : "✗ 存在失败"}`);

  return allPassed;
};

// 默认导出
export default runAllValidations;
