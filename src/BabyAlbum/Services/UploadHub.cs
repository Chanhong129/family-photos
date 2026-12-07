using Microsoft.JSInterop;

namespace BabyAlbum.Services;

public sealed class UploadHub : IAsyncDisposable
{
    private readonly IJSRuntime _js;
    private readonly LocalSettings _settings;
    private IJSObjectReference? _mod;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private DotNetObjectReference<UploadHub>? _self;

    public int Completed { get; private set; }
    public int Total { get; private set; }
    public int Percent { get; private set; }
    public bool Running { get; private set; }
    public string? Message { get; private set; }
    public event Action? Changed;

    public UploadHub(IJSRuntime js, LocalSettings settings)
    {
        _js = js;
        _settings = settings;
    }

    public async Task ResumeIfNeededAsync()
    {
        if (string.IsNullOrWhiteSpace(_settings.AccessCode) || string.IsNullOrWhiteSpace(_settings.UploaderName)) return;
        var pending = await RestoreAsync();
        if (pending.Count == 0 || Running) return;
        await RunAsync(pending, includeOriginal: false, batchId: Guid.NewGuid().ToString());
    }

    public async Task<List<string>> RestoreAsync()
    {
        var mod = await Module();
        var rows = await mod.InvokeAsync<RestoredFile[]>("restoreQueue");
        return rows.Select(row => row.Id).Where(id => !string.IsNullOrEmpty(id)).ToList()!;
    }

    public async Task RunAsync(IReadOnlyList<string> ids, bool includeOriginal, string batchId)
    {
        if (ids.Count == 0) return;
        await _gate.WaitAsync();
        Running = true;
        Total = ids.Count;
        Completed = 0;
        Percent = 0;
        Message = "올리는 중";
        Notify();
        try
        {
            var mod = await Module();
            _self ??= DotNetObjectReference.Create(this);
            foreach (var id in ids)
            {
                var result = await mod.InvokeAsync<JsUploadResult>(
                    "uploadOne", id, _settings.ApiBase, _settings.AccessCode, _settings.UploaderName, includeOriginal, batchId, _self);
                Completed++;
                Percent = result.Ok ? 100 : Percent;
                Message = result.Ok ? $"{Completed}/{Total}장" : result.Error;
                Notify();
            }
            Message = Completed == Total ? "다 올렸어요" : Message;
        }
        catch (Exception ex)
        {
            Message = ex.Message;
        }
        finally
        {
            Running = false;
            Notify();
            _gate.Release();
        }
    }

    [JSInvokable]
    public Task OnProgress(string id, int percent)
    {
        Percent = percent;
        Notify();
        return Task.CompletedTask;
    }

    private async Task<IJSObjectReference> Module()
        => _mod ??= await _js.InvokeAsync<IJSObjectReference>("import", "./js/uploader.js");

    private void Notify() => Changed?.Invoke();

    public async ValueTask DisposeAsync()
    {
        _self?.Dispose();
        if (_mod is not null) await _mod.DisposeAsync();
    }

    private sealed class RestoredFile
    {
        public string? Id { get; set; }
    }

    private sealed class JsUploadResult
    {
        public bool Ok { get; set; }
        public string? Error { get; set; }
    }
}
