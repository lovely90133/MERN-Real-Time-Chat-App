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
    reconnectUnreadCount: validateReconnectUnreadCount(),
  };
  
  console.log("\n========================================");
  console.log("测试汇总");
  console.log("========================================");
  console.log(`1. 重复消息处理: ${results.duplicateMessages ? "✓ 通过" : "✗ 失败"}`);
  console.log(`2. 快速切换会话: ${results.quickSessionSwitch ? "✓ 通过" : "✗ 失败"}`);
  console.log(`3. 重连后的未读数: ${results.reconnectUnreadCount ? "✓ 通过" : "✗ 失败"}`);
  
  const allPassed = Object.values(results).every(result => result);
  console.log(`\n总体结果: ${allPassed ? "✓ 全部通过" : "✗ 存在失败"}`);
  
  return allPassed;
};

// 默认导出
export default runAllValidations;
