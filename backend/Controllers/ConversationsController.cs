using backend.DTOs;
using backend.Helpers;
using backend.Hubs;
using backend.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using backend.Security;

namespace backend.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class ConversationsController : ControllerBase
    {
        private readonly IConversationService _conversationService;

        public ConversationsController(IConversationService conversationService)
        {
            _conversationService = conversationService;
        }

        [HttpPost("{userId2}")]
        [EnableRateLimiting(RateLimitPolicies.Messaging)]
        public async Task<IActionResult> StartConversation(int userId2)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var (result, conversationId) = await _conversationService.StartConversationAsync(userId.Value, userId2);
            return result switch
            {
                StartConversationResult.Success => Ok(new { conversationId }),
                StartConversationResult.UserNotFound => NotFound(new { error = "That account doesn't exist." }),
                StartConversationResult.CannotMessageSelf => BadRequest(new { error = "You can't message yourself." }),
                StartConversationResult.Blocked => StatusCode(StatusCodes.Status403Forbidden, new { error = "You can't message this person." }),
                _ => StatusCode(500)
            };
        }

        [HttpGet]
        public async Task<IActionResult> GetConversations()
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var conversations = await _conversationService.GetConversationsAsync(userId.Value);
            return Ok(conversations);
        }

        [HttpGet("{conversationId}/messages")]
        public async Task<IActionResult> GetMessages(int conversationId)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var (result, messages) = await _conversationService.GetMessagesAsync(conversationId, userId.Value);
            return result switch
            {
                GetMessagesResult.ConversationNotFound => NotFound(),
                GetMessagesResult.Success => Ok(messages),
                _ => StatusCode(500)
            };
        }

        [HttpPost("{conversationId}/messages")]
        [EnableRateLimiting(RateLimitPolicies.Messaging)]
        public async Task<IActionResult> SendMessage(int conversationId, [FromBody] SendMessageDto dto)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var (result, message) = await _conversationService.SendMessageAsync(conversationId, userId.Value, dto);
            return result switch
            {
                SendMessageResult.ConversationNotFound => NotFound(),
                SendMessageResult.Blocked => StatusCode(StatusCodes.Status403Forbidden, new { error = "You can't message this person." }),
                SendMessageResult.Success => Ok(message),
                _ => StatusCode(500)
            };
        }
    }
}