namespace backend.Interfaces
{
    public enum GetMessagesResult { Success, ConversationNotFound }
    public enum SendMessageResult { Success, ConversationNotFound, Blocked }
    public enum StartConversationResult { Success, UserNotFound, CannotMessageSelf, Blocked }
}