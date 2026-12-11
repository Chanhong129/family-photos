namespace BabyAlbum.Services;

public sealed class ToastBus
{
    private int _token;
    public string? Message { get; private set; }
    public event Action? Changed;

    public void Show(string message)
    {
        Message = message;
        var token = ++_token;
        Changed?.Invoke();
        _ = Clear(token);
    }

    private async Task Clear(int token)
    {
        await Task.Delay(2200);
        if (token != _token) return;
        Message = null;
        Changed?.Invoke();
    }
}
