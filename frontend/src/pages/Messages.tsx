import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { getFreshAccessToken } from "../Api";
import { HUB_ORIGIN } from "../apiBase";
import { Fragment, useState, useEffect } from "react";
import { useAuth } from "../context/useAuth";
import * as signalR from "@microsoft/signalr";
import {
  IncomingMessageSchema,
  MessageContentSchema,
} from "../schemas/messages";
import { Link, useLocation } from "react-router-dom";
import Avatar from "../components/Avatar";
import CountBadge from "../components/CountBadge";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import {
  clockTime,
  dayKey,
  dayLabel,
  fullDate,
  timeAgo,
} from "../utils/timeAgo";
import { apiErrorMessage } from "../utils/apiError";
import { useToast } from "../context/ToastContext";

interface Conversation {
  id: number;
  otherUser: {
    id: number;
    username: string;
    profilePic: string | null;
  };
  lastMessage: {
    content: string;
    createdAt: string;
    senderId: number;
  } | null;
  unreadCount: number;
}

interface FollowingUser {
  followingId: number;
  username: string;
  profilePic: string | null;
}

interface Message {
  id: number;
  content: string;
  createdAt: string;
  senderId: number;
  isRead: boolean;
  conversationId: number;
}

async function fetchConversations(): Promise<Conversation[]> {
  const response = await api.get("/conversations");
  return response.data;
}

async function getFollowing(): Promise<FollowingUser[]> {
  const response = await api.get("/follow/following");
  return response.data;
}

async function fetchMessages(conversationId: number): Promise<Message[]> {
  const response = await api.get(`/conversations/${conversationId}/messages`);
  return response.data;
}

export default function Messages() {
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [selectedConversationId, setSelectedConversationId] = useState<
    number | null
  >(
    (location.state as { conversationId?: number } | null)?.conversationId ??
      null,
  );
  const [messageText, setMessageText] = useState("");

  const { data: conversations = [], isLoading } = useQuery<Conversation[]>({
    queryKey: ["conversations"],
    queryFn: fetchConversations,
  });

  const { data: following = [] } = useQuery<FollowingUser[]>({
    queryKey: ["following"],
    queryFn: getFollowing,
  });

  const { data: messages = [] } = useQuery<Message[]>({
    queryKey: ["messages", selectedConversationId],
    queryFn: () => fetchMessages(selectedConversationId!),
    enabled: !!selectedConversationId,
  });

  const startConversation = async (userId: number) => {
    const response = await api.post(`/conversations/${userId}`);
    setSelectedConversationId(response.data.conversationId);
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };
  useEffect(() => {
    if (!user?.userId) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${HUB_ORIGIN}/hubs/chat`, {
        accessTokenFactory: getFreshAccessToken,
      })
      .withAutomaticReconnect()
      .build();

    connection.on("ReceiveMessage", (raw: unknown) => {
      const result = IncomingMessageSchema.safeParse(raw);
      if (!result.success) {
        console.error("Malformed message from SignalR:", result.error);
        return;
      }
      const message = result.data;
      // Append to that conversation's cached thread, if it has been opened.
      queryClient.setQueryData<Message[]>(
        ["messages", message.conversationId],
        (old) =>
          !old || old.some((m) => m.id === message.id)
            ? old
            : [...old, message],
      );

      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    });

    // The server adds this connection to the signed-in user's group itself,
    // based on the JWT — the client no longer says which user it is.
    connection
      .start()
      .catch((err) => console.error("SignalR connection failed:", err));

    return () => {
      connection.stop();
    };
  }, [user?.userId, queryClient]);

  const sendMessageMutation = useMutation({
    mutationFn: (content: string) =>
      api.post(`/conversations/${selectedConversationId}/messages`, {
        content,
      }),
    onSuccess: () => {
      setMessageText("");
    },
    onError: (error) =>
      toast(
        apiErrorMessage(error, "Couldn't send your message. Try again."),
        "error",
      ),
  });
  const handleSend = () => {
    const result = MessageContentSchema.safeParse(messageText);
    if (!result.success) {
      return;
    }
    sendMessageMutation.mutate(result.data);
  };

  const selectedConversation = conversations.find(
    (c) => c.id === selectedConversationId,
  );

  if (isLoading)
    return <p className="mt-8 text-center text-steel">Loading...</p>;

  const showChat = !!selectedConversationId;

  return (
    <div className="flex h-[calc(100dvh-4rem-env(safe-area-inset-bottom))] w-full overflow-hidden bg-surface md:h-dvh">
      {/* Conversation list */}
      <div
        className={`${showChat ? "hidden md:flex" : "flex"} w-full flex-col border-hairline bg-panel md:w-[300px] md:shrink-0 md:border-r lg:w-[340px]`}
      >
        <div className="flex items-center px-5 pb-2 pt-5 md:pt-6">
          <h1 className="text-[26px] leading-tight tracking-[-0.025em] md:text-[30px]">
            Messages
          </h1>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto py-3">
          {following.length > 0 && (
            <div>
              <p className="mb-3 px-5 text-sm font-semibold text-steel">
                Start a chat
              </p>
              <div className="flex gap-4 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
                {following.map((u) => (
                  <button
                    key={u.followingId}
                    onClick={() => startConversation(u.followingId)}
                    className="flex shrink-0 flex-col items-center gap-1.5"
                  >
                    <span className="rounded-full p-0.5 ring-2 ring-primary/30 transition hover:ring-primary">
                      <Avatar src={u.profilePic} name={u.username} size={52} />
                    </span>
                    <span className="max-w-14 truncate text-center text-xs text-charcoal">
                      {u.username}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="mb-2 px-5 text-sm font-semibold text-steel">Recent</p>
            {conversations.length === 0 ? (
              <p className="px-5 text-sm text-steel">
                {following.length > 0
                  ? "No conversations yet. Pick someone above to start one."
                  : "No conversations yet. Follow people to start chatting."}
              </p>
            ) : (
              <div className="flex flex-col">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConversationId(conv.id)}
                    className={`flex items-center gap-3 border-y px-5 py-3 text-left transition-colors ${
                      selectedConversationId === conv.id
                        ? "border-hairline bg-surface"
                        : "border-transparent hover:bg-surface-strong/50"
                    }`}
                  >
                    <Avatar
                      src={conv.otherUser.profilePic}
                      name={conv.otherUser.username}
                      size={48}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[15px] font-semibold text-ink-deep">
                          {conv.otherUser.username}
                        </p>
                        {conv.lastMessage && (
                          <span className="shrink-0 text-xs text-steel">
                            {timeAgo(conv.lastMessage.createdAt)}
                          </span>
                        )}
                      </div>
                      <p
                        className={`truncate text-sm ${conv.unreadCount > 0 ? "font-semibold text-ink-deep" : "text-steel"}`}
                      >
                        {conv.lastMessage
                          ? conv.lastMessage.content
                          : "No messages yet"}
                      </p>
                    </div>
                    <CountBadge count={conv.unreadCount} className="shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chat pane */}
      <div
        className={`${showChat ? "fixed inset-0 z-50 flex pb-[env(safe-area-inset-bottom)] md:static md:z-auto md:pb-0" : "hidden md:flex"} min-w-0 flex-1 flex-col bg-surface`}
      >
        {selectedConversation ? (
          <>
            <div className="flex items-center gap-3 border-b border-hairline bg-surface px-3 py-3.5 md:px-7">
              <button
                onClick={() => setSelectedConversationId(null)}
                aria-label="Back to conversations"
                className="icon-btn md:hidden"
              >
                <ArrowLeft size={20} />
              </button>
              <Link
                to={`/user/${selectedConversation.otherUser.id}`}
                className="flex min-w-0 items-center gap-3"
              >
                <Avatar
                  src={selectedConversation.otherUser.profilePic}
                  name={selectedConversation.otherUser.username}
                  size={44}
                />
                <span className="min-w-0">
                  <span className="block truncate text-base font-bold text-ink-deep hover:underline">
                    {selectedConversation.otherUser.username}
                  </span>
                  <span className="block truncate text-[13px] text-stone">
                    @{selectedConversation.otherUser.username}
                  </span>
                </span>
              </Link>
            </div>

            <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-4 py-4 md:px-7">
              {messages.map((msg, i) => {
                const isMe = msg.senderId === Number(user?.userId);
                const prev = messages[i - 1];
                const next = messages[i + 1];
                // New day: show a date divider above the message.
                const newDay =
                  !prev || dayKey(prev.createdAt) !== dayKey(msg.createdAt);
                // Show the time under the last message of a run: same sender,
                // same day, sent within 5 minutes of each other.
                const endsRun =
                  !next ||
                  next.senderId !== msg.senderId ||
                  dayKey(next.createdAt) !== dayKey(msg.createdAt) ||
                  new Date(next.createdAt).getTime() -
                    new Date(msg.createdAt).getTime() >
                    5 * 60_000;
                return (
                  <Fragment key={msg.id}>
                    {newDay && (
                      <div className="my-3 flex items-center gap-3 text-sm font-bold text-charcoal">
                        <span className="h-[9px] w-[9px] rounded-[2px] bg-primary" />
                        {dayLabel(msg.createdAt)}
                        <span className="h-px flex-1 bg-hairline" />
                      </div>
                    )}
                    <div
                      className={`relative flex flex-col ${isMe ? "items-end" : "items-start pl-[42px]"} ${endsRun ? "mb-2.5" : ""}`}
                    >
                      {/* Their picture sits beside the last bubble of a run. */}
                      {!isMe && endsRun && (
                        <span className="absolute bottom-[22px] left-0">
                          <Avatar
                            src={selectedConversation.otherUser.profilePic}
                            name={selectedConversation.otherUser.username}
                            size={32}
                          />
                        </span>
                      )}
                      <div
                        title={fullDate(msg.createdAt)}
                        className={`max-w-[75%] whitespace-pre-wrap break-words rounded-lg px-[15px] py-2.5 text-[15px] leading-[1.45] ${
                          isMe
                            ? "bg-[#0047ff] text-white"
                            : "bg-surface-soft text-ink-deep"
                        }`}
                      >
                        {msg.content}
                      </div>
                      {endsRun && (
                        <time
                          dateTime={msg.createdAt}
                          className="mt-1 text-xs leading-[18px] text-steel"
                        >
                          {clockTime(msg.createdAt)}
                        </time>
                      )}
                    </div>
                  </Fragment>
                );
              })}
              {/* Remounts when a message arrives, scrolling it into view. */}
              <div
                key={`${selectedConversationId}-${messages.length}`}
                ref={(el) => el?.scrollIntoView({ behavior: "smooth" })}
              />
            </div>

            <div className="flex items-center gap-2 border-t border-hairline bg-surface p-3 md:px-7 md:py-4">
              <input
                type="text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && messageText.trim()) {
                    handleSend();
                  }
                }}
                placeholder="Write a message…"
                aria-label="Message"
                className="search-pill h-11"
              />
              <button
                onClick={handleSend}
                disabled={sendMessageMutation.isPending || !messageText.trim()}
                className="btn-primary h-11 w-11 shrink-0 p-0"
                aria-label="Send message"
              >
                <Send size={18} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary-soft text-primary-deep">
              <MessageCircle size={30} />
            </span>
            <h2 className="text-xl font-bold">Your messages</h2>
            <p className="max-w-xs text-sm text-steel">
              Pick a conversation, or start a new chat with someone you follow.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
