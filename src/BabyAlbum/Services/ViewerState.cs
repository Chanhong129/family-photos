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
    public bool CommentsOpen { get; private set; }
    public bool HistoryPushed { get; set; }
    public event Action? Changed;

    [JSInvokable]
    public static void OnBrowserBack()
    {
        var state = Active;
        if (state is { IsOpen: true })
        {
            state.HistoryPushed = false;
            state.Close();
            return;
        }
        var detail = FeedDetailState.Active;
        if (detail is null || !detail.IsOpen) return;
        detail.HistoryPushed = false;
        detail.Close();
    }

    public PhotoDto? Current =>
        IsOpen && Index >= 0 && Index < Photos.Count ? Photos[Index] : null;

    public void Open(List<PhotoDto> photos, int index, bool comments = false)
    {
        if (photos.Count == 0) return;
        Photos = photos;
        Index = Math.Clamp(index, 0, photos.Count - 1);
        IsOpen = true;
        CommentsOpen = comments;
        Changed?.Invoke();
    }

    public void OpenComments()
    {
        if (!IsOpen || CommentsOpen) return;
        CommentsOpen = true;
        Changed?.Invoke();
    }

    public void CloseComments()
    {
        if (!CommentsOpen) return;
        CommentsOpen = false;
        Changed?.Invoke();
    }

    public void Close()
    {
        if (!IsOpen) return;
        IsOpen = false;
        CommentsOpen = false;
        Changed?.Invoke();
    }

    public void Step(int delta) => SetIndex(Index + delta);

    public void SetIndex(int index)
    {
        if (!IsOpen || Photos.Count == 0) return;
        var next = Math.Clamp(index, 0, Photos.Count - 1);
        if (next == Index) return;
        Index = next;
        CommentsOpen = false;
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
