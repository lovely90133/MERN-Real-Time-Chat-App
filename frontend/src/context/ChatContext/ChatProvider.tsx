import { useEffect, useState, useRef, useCallback } from "react";
import { ChatContext } from "./ChatContext";
import type {
  ChatProviderProps,
  Message,
  MessageDataType,
  User,
} from "./types";
import { useAuth } from "@/hooks/useAuth";
import toast from "react-hot-toast";

export const ChatProvider = ({ children }: ChatProviderProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [unseenMessages, setUnseenMessages] = useState<Record<string, number>>(
    {}
  );

  const { socket, axios } = useAuth();

  const selectedUserRef = useRef<User | null>(null);
  const processedMessageIdsRef = useRef<Set<string>>(new Set());
  const messageIdsBySenderRef = useRef<Record<string, Set<string>>>({});
  const currentSocketRef = useRef<typeof socket | null>(null);
  const handlersRef = useRef({
    handleNewMessage: handleNewMessage,
    handleMessageSeen: handleMessageSeen,
    handleMessagesSeen: handleMessagesSeen,
  });

  useEffect(() => {
    handlersRef.current = {
      handleNewMessage,
      handleMessageSeen,
      handleMessagesSeen,
    };
  }, [handleNewMessage, handleMessageSeen, handleMessagesSeen]);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  const getUsers = async () => {
    try {
      const { data } = await axios.get("/api/messages/users");
      if (data.success) {
        setUsers(data.users);
        setUnseenMessages(data.unseenMessages);
      }
    } catch (error) {
      toast.error((error as Error).message);
      console.log(error);
    }
  };

  const getMessages = async (userId: string) => {
    try {
      setLoadingMessages(true);
      const { data } = await axios.get(`/api/messages/${userId}`);
      if (data.success) {
        const newMessages = Array.isArray(data.messages)
          ? data.messages
          : [data.messages];
        setMessages(newMessages);

        newMessages.forEach((msg: Message) => {
          if (msg._id) {
            processedMessageIdsRef.current.add(msg._id);
          }
        });
      }
    } catch (error) {
      toast.error((error as Error).message);
      console.log(error);
    } finally {
      setLoadingMessages(false);
    }
  };

  const sendMessage = async (messageData: MessageDataType) => {
    try {
      setSendingMessage(true);
      const { data } = await axios.post(
        `/api/messages/send/${selectedUser?._id}`,
        messageData
      );

      if (data.success) {
        const newMessage = data.newMessage;
        if (newMessage._id) {
          processedMessageIdsRef.current.add(newMessage._id);
        }
        setMessages((prevMessage) => [...prevMessage, newMessage]);
        setSendingMessage(false);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      setSendingMessage(false);
      toast.error((error as Error).message);
      console.log(error);
    }
  };

  const markMessagesAsSeen = async (userId: string) => {
    try {
      await axios.put(`/api/messages/mark-all/${userId}`);
      setUnseenMessages((prev) => ({
        ...prev,
        [userId]: 0,
      }));
    } catch (error) {
      console.log(error);
    }
  };

  const handleMessageSeen = useCallback(({ messageId }: { messageId: string }) => {
    setMessages((prevMessages) =>
      prevMessages.map((msg) =>
        msg._id === messageId ? { ...msg, seen: true } : msg
      )
    );
  }, []);

  const handleMessagesSeen = useCallback(({
    senderId,
    receiverId,
  }: {
    senderId: string;
    receiverId: string;
  }) => {
    setMessages((prevMessages) =>
      prevMessages.map((msg) =>
        msg.senderId === senderId && msg.receiverId === receiverId
          ? { ...msg, seen: true }
          : msg
      )
    );
  }, []);

  const handleNewMessage = useCallback((newMessage: Message) => {
    const currentSelectedUser = selectedUserRef.current;
    const messageId = newMessage._id;

    if (!messageId) {
      console.warn("Received message without _id, skipping");
      return;
    }

    if (processedMessageIdsRef.current.has(messageId)) {
      console.log(`Duplicate message detected: ${messageId}, skipping`);
      return;
    }

    processedMessageIdsRef.current.add(messageId);

    const isCurrentUserMessage =
      currentSelectedUser && newMessage.senderId === currentSelectedUser._id;

    if (isCurrentUserMessage) {
      newMessage.seen = true;
      setMessages((prevMessages) => [...prevMessages, newMessage]);
      axios.put(`/api/messages/mark/${newMessage._id}`).catch(console.error);
    } else {
      const senderId = newMessage.senderId;
      if (!senderId) return;

      if (!messageIdsBySenderRef.current[senderId]) {
        messageIdsBySenderRef.current[senderId] = new Set();
      }

      if (messageIdsBySenderRef.current[senderId].has(messageId)) {
        console.log(`Message ${messageId} already counted for sender ${senderId}, skipping`);
        return;
      }

      messageIdsBySenderRef.current[senderId].add(messageId);

      setUnseenMessages((prevUnseenMessages) => ({
        ...prevUnseenMessages,
        [senderId]: prevUnseenMessages[senderId]
          ? prevUnseenMessages[senderId] + 1
          : 1,
      }));
    }
  }, [axios]);

  useEffect(() => {
    if (!socket) return;

    const { handleNewMessage, handleMessageSeen, handleMessagesSeen } = handlersRef.current;

    if (currentSocketRef.current && currentSocketRef.current !== socket) {
      currentSocketRef.current.off("newMessage", handleNewMessage);
      currentSocketRef.current.off("messageSeen", handleMessageSeen);
      currentSocketRef.current.off("messagesSeen", handleMessagesSeen);
    }

    socket.on("newMessage", handleNewMessage);
    socket.on("messageSeen", handleMessageSeen);
    socket.on("messagesSeen", handleMessagesSeen);

    currentSocketRef.current = socket;

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("messageSeen", handleMessageSeen);
      socket.off("messagesSeen", handleMessagesSeen);
      currentSocketRef.current = null;
    };
  }, [socket]);

  useEffect(() => {
    if (selectedUser) {
      markMessagesAsSeen(selectedUser._id);
    }
  }, [selectedUser]);

  const value = {
    loadingMessages,
    setLoadingMessages,
    messages,
    users,
    selectedUser,
    getUsers,
    setMessages,
    sendMessage,
    setSelectedUser,
    unseenMessages,
    setUnseenMessages,
    getMessages,
    sendingMessage,
  };
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
