using BabyAlbum.Models;
using Microsoft.JSInterop;

namespace BabyAlbum.Services;

public sealed class ViewerState
{
    public static ViewerState? Active { get; private set; }

    public ViewerState() => Active = this;

    public List<PhotoDto> Photos { get; private set; } = [];
    public int Index { get; private set; }
    public bool IsOpen { get; private set; }
    public bool HistoryPushed { get; set; }
    public string? ImageUrl { get; private set; }
    public string? ImageTitle { get; private set; }
    public string? ImageDate { get; private set; }
    public event Action? Changed;

    [JSInvokable]
    public static void OnBrowserBack()
    {
        var state = Active;
        if (state is null || !state.IsOpen) return;
        state.HistoryPushed = false;
        state.Close();
    }

    public PhotoDto? Current =>
        IsOpen && Index >= 0 && Index < Photos.Count ? Photos[Index] : null;

    public void Open(List<PhotoDto> photos, int index)
    {
        if (photos.Count == 0) return;
        Photos = photos;
        Index = Math.Clamp(index, 0, photos.Count - 1);
        ImageUrl = ImageTitle = ImageDate = null;
        IsOpen = true;
        Changed?.Invoke();
    }

    public void OpenImage(string url, string title, string date)
    {
        if (string.IsNullOrWhiteSpace(url)) return;
        Photos = [];
        Index = 0;
        ImageUrl = url;
        ImageTitle = title;
        ImageDate = date;
        IsOpen = true;
        Changed?.Invoke();
    }

    public void Close()
    {
        if (!IsOpen) return;
        IsOpen = false;
        ImageUrl = ImageTitle = ImageDate = null;
        Changed?.Invoke();
    }

    public void Step(int delta) => SetIndex(Index + delta);

    public void SetIndex(int index)
    {
        if (!IsOpen || Photos.Count == 0) return;
        var next = Math.Clamp(index, 0, Photos.Count - 1);
        if (next == Index) return;
        Index = next;
        Changed?.Invoke();
    }

    public void RemoveCurrent()
    {
        if (!IsOpen || Photos.Count == 0) return;
        Photos.RemoveAt(Index);
        if (Photos.Count == 0) IsOpen = false;
        else if (Index >= Photos.Count) Index = Photos.Count - 1;
        Changed?.Invoke();
    }

    public void Notify() => Changed?.Invoke();
}
