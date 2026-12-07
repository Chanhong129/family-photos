using BabyAlbum.Models;

namespace BabyAlbum.Services;

public sealed class ViewerState
{
    public List<PhotoDto> Photos { get; private set; } = [];
    public int Index { get; private set; }
    public bool IsOpen { get; private set; }
    public bool HistoryPushed { get; set; }
    public event Action? Changed;

    public PhotoDto? Current =>
        IsOpen && Index >= 0 && Index < Photos.Count ? Photos[Index] : null;

    public void Open(List<PhotoDto> photos, int index)
    {
        if (photos.Count == 0) return;
        Photos = photos;
        Index = Math.Clamp(index, 0, photos.Count - 1);
        IsOpen = true;
        Changed?.Invoke();
    }

    public void Close()
    {
        if (!IsOpen) return;
        IsOpen = false;
        Changed?.Invoke();
    }

    public void Step(int delta)
    {
        if (!IsOpen || Photos.Count == 0) return;
        Index = (Index + delta + Photos.Count) % Photos.Count;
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
