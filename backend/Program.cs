using backend.Data;
using backend.Hubs;
using backend.Interfaces;
using backend.Services;
using CloudinaryDotNet;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using System.Text;
using System.Threading.RateLimiting;
using backend.Helpers;
using backend.Security;
using Microsoft.AspNetCore.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

builder.Services.AddOpenApi();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

var jwtKey = builder.Configuration["Jwt:Key"];
var jwtIssuer = builder.Configuration["Jwt:Issuer"];
var jwtAudience = builder.Configuration["Jwt:Audience"];

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey!)),
            // The same server issues and checks tokens, so no clock tolerance is needed:
            // a 15-minute token is rejected after 15 minutes (the default allows 5 more).
            ClockSkew = TimeSpan.Zero
        };

        // Browsers can't send an Authorization header on WebSocket connections,
        // so SignalR passes the JWT as ?access_token=... — accept it for the hub only.
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(accessToken) &&
                    context.HttpContext.Request.Path.StartsWithSegments("/hubs/chat"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

// ---- Rate limits: password guessing, spam and bot sign-ups ----
builder.Services.Configure<RateLimitSettings>(builder.Configuration.GetSection(RateLimitSettings.Section));
var limits = builder.Configuration.GetSection(RateLimitSettings.Section).Get<RateLimitSettings>() ?? new RateLimitSettings();
builder.Services.AddSingleton<ILoginThrottle, LoginThrottle>();
builder.Services.AddSingleton<IImageUrlPolicy, ImageUrlPolicy>();

// Don't announce the server software in every response.
builder.WebHost.ConfigureKestrel(o => o.AddServerHeader = false);

// Behind Vercel and Render the socket address is a proxy's, so use the visitor's
// address from X-Forwarded-For. It can be faked, which is why sign-ups also have a
// total cap and logins are also limited per account.
static string Visitor(HttpContext ctx)
{
    var forwarded = ctx.Request.Headers["X-Forwarded-For"].ToString().Split(',', 2)[0].Trim();
    return forwarded.Length > 0 ? forwarded : ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}

// Signed-in actions are counted per user, which can't be faked.
static string UserOrVisitor(HttpContext ctx) =>
    ctx.User.GetCurrentUserId() is int id ? $"user:{id}" : $"ip:{Visitor(ctx)}";

static FixedWindowRateLimiterOptions PerWindow(int permits, TimeSpan window) =>
    new() { PermitLimit = permits, Window = window, QueueLimit = 0 };

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, token) =>
    {
        var seconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry)
            ? Math.Max(1, (int)Math.Ceiling(retry.TotalSeconds))
            : 60;
        context.HttpContext.Response.Headers.RetryAfter = seconds.ToString();
        var wait = seconds < 120 ? $"{seconds} seconds" : $"{(int)Math.Ceiling(seconds / 60.0)} minutes";
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { error = $"You're doing that too often. Try again in {wait}." }, token);
    };

    options.AddPolicy(RateLimitPolicies.Login, ctx => RateLimitPartition.GetFixedWindowLimiter(
        $"login:{Visitor(ctx)}", _ => PerWindow(limits.LoginsPerMinute, TimeSpan.FromMinutes(1))));
    options.AddPolicy(RateLimitPolicies.Signup, ctx => RateLimitPartition.GetFixedWindowLimiter(
        $"signup:{Visitor(ctx)}", _ => PerWindow(limits.SignupsPerHourPerVisitor, TimeSpan.FromHours(1))));
    options.AddPolicy(RateLimitPolicies.Posting, ctx => RateLimitPartition.GetFixedWindowLimiter(
        $"post:{UserOrVisitor(ctx)}", _ => PerWindow(limits.PostsPerMinute, TimeSpan.FromMinutes(1))));
    options.AddPolicy(RateLimitPolicies.Messaging, ctx => RateLimitPartition.GetFixedWindowLimiter(
        $"msg:{UserOrVisitor(ctx)}", _ => PerWindow(limits.MessagesPerMinute, TimeSpan.FromMinutes(1))));
    options.AddPolicy(RateLimitPolicies.Social, ctx => RateLimitPartition.GetFixedWindowLimiter(
        $"social:{UserOrVisitor(ctx)}", _ => PerWindow(limits.SocialActionsPerMinute, TimeSpan.FromMinutes(1))));

    // Total sign-ups across all visitors, on top of the per-visitor limit.
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        HttpMethods.IsPost(ctx.Request.Method) &&
        ctx.Request.Path.StartsWithSegments("/api/auth/register", StringComparison.OrdinalIgnoreCase)
            ? RateLimitPartition.GetFixedWindowLimiter("signup:all", _ => PerWindow(limits.SignupsPerHourTotal, TimeSpan.FromHours(1)))
            : RateLimitPartition.GetNoLimiter("none"));
});

builder.Host.UseSerilog((context, config) =>
{
    config.WriteTo.Console(new Serilog.Formatting.Json.JsonFormatter())
          // Request logs include the full address, and chat sockets carry the login token in it.
          .MinimumLevel.Override("Microsoft.AspNetCore.Hosting.Diagnostics", Serilog.Events.LogEventLevel.Warning)
          .Enrich.FromLogContext();
});

builder.Services.AddScoped<ICommentService, CommentService>();
builder.Services.AddScoped<IPostService, PostService>();
builder.Services.AddScoped<ILikeService, LikeService>();
builder.Services.AddScoped<IFollowService, FollowService>();
builder.Services.AddScoped<INotificationService, NotificationService>();
builder.Services.AddScoped<IConversationService, ConversationService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ITokenService, TokenService>();

builder.Services.AddSignalR();
builder.Services.AddProblemDetails();

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? new[] { "https://social-media-tau-eight.vercel.app", "http://localhost:5173" };

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var cloudinaryConfig = builder.Configuration.GetSection("Cloudinary");
var account = new Account(
    cloudinaryConfig["CloudName"],
    cloudinaryConfig["ApiKey"],
    cloudinaryConfig["ApiSecret"]
);
var cloudinary = new Cloudinary(account);
builder.Services.AddSingleton(cloudinary);

var app = builder.Build();

// Refuse to start with a signing key anyone could know: with it, anyone can
// create a valid login for any user. Set Jwt__Key to a long random value.
if (JwtKeyCheck.Problem(jwtKey) is { } keyProblem)
    throw new InvalidOperationException(
        $"Jwt:Key can't be used because {keyProblem}. Set the Jwt__Key environment variable " +
        $"(or a user secret in development) to a random value of at least {JwtKeyCheck.MinimumBytes} characters.");

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
}

// Turn unhandled exceptions into a logged JSON 500. The handler re-runs the
// pipeline, so the response still goes through CORS and the browser can read it
// (otherwise it shows up as a misleading "CORS header missing" error).
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var feature = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>();
    var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("UnhandledException");
    logger.LogError(feature?.Error, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);

    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    await context.Response.WriteAsJsonAsync(new { error = "Something went wrong on the server. Please try again." });
}));

// Security headers on every API response (set when the response starts, so error
// responses get them too). The API only returns JSON, so it can forbid everything else.
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        var h = context.Response.Headers;
        h["X-Content-Type-Options"] = "nosniff";
        h["X-Frame-Options"] = "DENY";
        h["Referrer-Policy"] = "no-referrer";
        if (!app.Environment.IsDevelopment())
        {
            h["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
            h["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
        }
        return Task.CompletedTask;
    });
    await next();
});

app.UseSerilogRequestLogging();

app.UseHttpsRedirection();
app.UseCors("AllowFrontend");
app.UseAuthentication();
app.UseRateLimiter(); // after authentication, so limits can be counted per user
app.UseAuthorization();
app.MapControllers();
// Close chat sockets when their login expires; the site reconnects with a fresh token.
app.MapHub<ChatHub>("/hubs/chat", o => o.CloseOnAuthenticationExpiration = true);
app.Run();