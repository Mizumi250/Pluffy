using System.Threading.Channels;

namespace Pluff.AspNet.Runtime;

public sealed class BackgroundTaskQueue : BackgroundService
{
    private readonly Channel<WorkItem> _queue = Channel.CreateUnbounded<WorkItem>(
        new UnboundedChannelOptions { SingleReader = true, SingleWriter = false });
    private int _pendingWork;

    public bool HasPendingWork => Volatile.Read(ref _pendingWork) > 0;

    public bool Enqueue(
        Func<CancellationToken, Task> work,
        int tries = 1,
        TimeSpan? timeout = null,
        Func<CancellationToken, Task>? onFailure = null) =>
        EnqueueCore(
            (_, cancellationToken) => work(cancellationToken),
            tries,
            timeout,
            null,
            onFailure is null ? null : (_, cancellationToken) => onFailure(cancellationToken));

    public bool EnqueuePersistent(
        Func<int, CancellationToken, Task> work,
        int tries,
        Func<int, Exception, CancellationToken, Task> onRetry,
        Func<Exception, CancellationToken, Task> onFailure,
        Func<Task> onCompleted) =>
        EnqueueCore(work, tries, null, onRetry, onFailure, onCompleted);

    private bool EnqueueCore(
        Func<int, CancellationToken, Task> work,
        int tries,
        TimeSpan? timeout,
        Func<int, Exception, CancellationToken, Task>? onRetry,
        Func<Exception, CancellationToken, Task>? onFailure,
        Func<Task>? onCompleted = null)
    {
        Interlocked.Increment(ref _pendingWork);
        if (_queue.Writer.TryWrite(new WorkItem(work, Math.Max(1, tries), timeout, onRetry, onFailure, onCompleted)))
            return true;
        Interlocked.Decrement(ref _pendingWork);
        return false;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var item in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                for (var attempt = 1; attempt <= item.Tries; attempt++)
                {
                    using var attemptToken = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
                    if (item.Timeout is { } timeout) attemptToken.CancelAfter(timeout);
                    try
                    {
                        await item.Work(attempt, attemptToken.Token);
                        break;
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                    {
                        return;
                    }
                    catch (Exception exception)
                    {
                        if (attempt < item.Tries)
                        {
                            Console.Error.WriteLine($"[ASP.NET queue] Attempt {attempt}/{item.Tries} failed; retrying: {exception}");
                            if (item.OnRetry is not null)
                            {
                                try
                                {
                                    await item.OnRetry(attempt, exception, stoppingToken);
                                }
                                catch (Exception retryException)
                                {
                                    Console.Error.WriteLine($"[ASP.NET queue] Could not prepare retry: {retryException}");
                                }
                            }
                            try
                            {
                                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
                            }
                            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                            {
                                return;
                            }
                            continue;
                        }

                        Console.Error.WriteLine($"[ASP.NET queue] Work failed after {attempt} attempt(s): {exception}");
                        if (item.OnFailure is not null)
                        {
                            try
                            {
                                await item.OnFailure(exception, stoppingToken);
                            }
                            catch (Exception failureException)
                            {
                                Console.Error.WriteLine($"[ASP.NET queue] Failure handler failed: {failureException}");
                            }
                        }
                    }
                }
            }
            finally
            {
                try
                {
                    if (item.OnCompleted is not null) await item.OnCompleted();
                }
                catch (Exception exception)
                {
                    Console.Error.WriteLine($"[ASP.NET queue] Completion handler failed: {exception}");
                }
                finally
                {
                    Interlocked.Decrement(ref _pendingWork);
                }
            }
        }
    }

    private sealed record WorkItem(
        Func<int, CancellationToken, Task> Work,
        int Tries,
        TimeSpan? Timeout,
        Func<int, Exception, CancellationToken, Task>? OnRetry,
        Func<Exception, CancellationToken, Task>? OnFailure,
        Func<Task>? OnCompleted);
}
