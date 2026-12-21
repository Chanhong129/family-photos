using Microsoft.JSInterop;

namespace BabyAlbum.Services;

public sealed class UploadHub : IAsyncDisposable
{
    private readonly IJSRuntime _js;
    private readonly LocalSettings _settings;
    private IJSObjectReference? _mod;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private DotNetObjectReference<UploadHub>? _self;
    private int _notice;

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

    /// <summary>고른 사진은 대기열에만 둡니다. 올리기 버튼을 누르기 전에는 서버로 보내지 않습니다.</summary>
    public Task ResumeIfNeededAsync() => Task.CompletedTask;

    public async Task<List<string>> RestoreAsync()
    {
        var mod = await Module();
        var rows = await mod.InvokeAsync<RestoredFile[]>("restoreQueue");
        return rows.Select(row => row.Id).Where(id => !string.IsNullOrEmpty(id)).ToList()!;
    }

    public async Task<UploadRun> RunAsync(IReadOnlyList<string> ids, string batchId)
    {
        if (ids.Count == 0) return new UploadRun(0, null);
        await _gate.WaitAsync();
        _notice++;
        Running = true;
        Total = ids.Count;
        Completed = 0;
        Percent = 0;
        Message = "올리는 중";
        Notify();
        try
        {
            if (string.IsNullOrWhiteSpace(_settings.SessionToken))
            {
                Message = "로그인이 풀렸어요. 암호와 이름으로 다시 들어가 주세요.";
                return new UploadRun(0, Message);
            }
            if (string.IsNullOrWhiteSpace(_settings.UploaderName))
            {
                Message = "이름을 알 수 없어서 올리지 못했어요.";
                return new UploadRun(0, Message);
            }
            var mod = await Module();
            _self ??= DotNetObjectReference.Create(this);
            var succeeded = 0;
            var photoIds = new List<string>();
            foreach (var id in ids)
            {
                var result = await mod.InvokeAsync<JsUploadResult>(
                    "uploadOne", id, _settings.ApiBase, _settings.AccessCode, _settings.UploaderName,
                    batchId, _settings.SessionToken, _settings.DeviceId, _self);
                if (!result.Ok)
                {
                    Message = string.IsNullOrWhiteSpace(result.Error) ? "사진을 올리지 못했어요." : result.Error;
                    return new UploadRun(succeeded, Message, photoIds);
                }
                if (!string.IsNullOrEmpty(result.Id)) photoIds.Add(result.Id);
                succeeded++;
                Completed = succeeded;
                Percent = 100;
                Message = $"{Completed}/{Total}장";
                Notify();
            }
            Message = "다 올렸어요";
            return new UploadRun(succeeded, null, photoIds);
        }
        catch (Exception ex)
        {
            Message = ex.Message;
            return new UploadRun(Completed, ex.Message);
        }
        finally
        {
            Running = false;
            Notify();
            if (Message is not null)
                _ = DismissNotice(_notice);
            _gate.Release();
        }
    }

    private async Task DismissNotice(int token)
    {
        await Task.Delay(2500);
        if (token != _notice || Running) return;
        Message = null;
        Notify();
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
        public string? Id { get; set; }
    }
}

public sealed record UploadRun(int Succeeded, string? Error, IReadOnlyList<string>? PhotoIds = null);
