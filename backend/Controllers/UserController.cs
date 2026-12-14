using backend.DTOs;
using backend.Helpers;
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
    public class UserController : ControllerBase
    {
        private readonly IUserService _userService;

        public UserController(IUserService userService)
        {
            _userService = userService;
        }

        [HttpGet("search")]
        public async Task<IActionResult> SearchUsers([FromQuery] string query)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            return Ok(await _userService.SearchUsersAsync(query, userId.Value));
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetUserById(int id)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var user = await _userService.GetUserByIdAsync(id, userId.Value);
            if (user == null) return NotFound();

            return Ok(user);
        }

        [HttpGet("by-username/{username}")]
        public async Task<IActionResult> GetUserByUsername(string username)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var user = await _userService.GetUserByUsernameAsync(username, userId.Value);
            return user == null ? NotFound() : Ok(user);
        }

        [HttpPatch]
        public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            var (result, user) = await _userService.UpdateProfileAsync(userId.Value, dto);
            return result switch
            {
                UpdateProfileResult.Success => Ok(user),
                UpdateProfileResult.ImageNotAllowed => BadRequest(new { error = "Use the photo button to upload a picture; links to other websites aren't allowed." }),
                _ => Unauthorized()
            };
        }

        [HttpPost("{id:int}/block")]
        [EnableRateLimiting(RateLimitPolicies.Social)]
        public async Task<IActionResult> Block(int id)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            return await _userService.BlockAsync(userId.Value, id) switch
            {
                BlockResult.Success => Ok(new { message = "Blocked" }),
                BlockResult.CannotBlockSelf => BadRequest(new { error = "You can't block yourself." }),
                _ => NotFound(new { error = "That account doesn't exist." })
            };
        }

        [HttpDelete("{id:int}/block")]
        [EnableRateLimiting(RateLimitPolicies.Social)]
        public async Task<IActionResult> Unblock(int id)
        {
            int? userId = User.GetCurrentUserId();
            if (userId == null) return Unauthorized();

            return await _userService.UnblockAsync(userId.Value, id)
                ? Ok(new { message = "Unblocked" })
                : NotFound(new { error = "You haven't blocked this account." });
        }
    }
}