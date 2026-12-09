namespace BabyAlbum.Logic;

/// <summary>피드는 다음 페이지가 남아 있는 동안 묶음을 그리지 않습니다.</summary>
public static class FeedList
{
    public static bool CanShow(bool loaded, bool hasMore) => loaded && !hasMore;
}
