using BabyAlbum.Models;

namespace BabyAlbum.Services;

public sealed class FeedDetailState
{
    public static FeedDetailState? Active { get; private set; }

    public FeedDetailState() => Active = this;

    public PhotoDto? Photo { get; private set; }
    public bool IsOpen => Photo is not null;
    public bool CommentsOpen { get; private set; }
    public bool HistoryPushed { get; set; }
    public event Action? Changed;

    public void Open(PhotoDto photo, bool comments = false)
    {
        Photo = photo;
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
        Photo = null;
        CommentsOpen = false;
        Changed?.Invoke();
    }

    public void Notify() => Changed?.Invoke();
}
