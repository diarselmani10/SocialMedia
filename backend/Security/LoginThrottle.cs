using System.Collections.Concurrent;
using Microsoft.Extensions.Options;

namespace backend.Security
{
    public interface ILoginThrottle
    {
        /// <summary>How long the account is locked for, or null if it can try.</summary>
        TimeSpan? LockedFor(string account);
        void RecordFailure(string account);
        void Reset(string account);
    }

    /// <summary>
    /// Locks an account after too many wrong passwords in a row, whichever
    /// address the attempts come from. In memory: fine for one server instance.
    /// </summary>
    public class LoginThrottle : ILoginThrottle
    {
        private readonly ConcurrentDictionary<string, List<DateTime>> _failures = new();
        private readonly int _maxFailures;
        private readonly TimeSpan _window;
        private readonly TimeProvider _clock;

        public LoginThrottle(IOptions<RateLimitSettings> settings, TimeProvider? clock = null)
        {
            _maxFailures = settings.Value.FailedLoginsPerAccount;
            _window = TimeSpan.FromMinutes(settings.Value.LockoutMinutes);
            _clock = clock ?? TimeProvider.System;
        }

        private static string Key(string account) => account.Trim().ToLowerInvariant();

        public TimeSpan? LockedFor(string account)
        {
            if (!_failures.TryGetValue(Key(account), out var times)) return null;
            lock (times)
            {
                var now = _clock.GetUtcNow().UtcDateTime;
                times.RemoveAll(t => now - t >= _window);
                if (times.Count < _maxFailures) return null;
                return times[0] + _window - now; // unlocks when the oldest failure ages out
            }
        }

        public void RecordFailure(string account)
        {
            var now = _clock.GetUtcNow().UtcDateTime;
            var times = _failures.GetOrAdd(Key(account), _ => new List<DateTime>());
            lock (times)
            {
                times.RemoveAll(t => now - t >= _window);
                times.Add(now);
            }

            // Keep memory bounded if someone tries thousands of different emails.
            if (_failures.Count > 10_000)
                foreach (var (key, list) in _failures)
                    lock (list)
                        if (list.Count == 0 || now - list[^1] >= _window) _failures.TryRemove(key, out _);
        }

        public void Reset(string account) => _failures.TryRemove(Key(account), out _);
    }
}
