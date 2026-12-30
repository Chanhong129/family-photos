namespace BabyAlbum.Logic;

/// <summary>피드 목록이 끝까지 왔는지 봅니다. 날짜를 먼저 연 피드는 완성된 날짜만 그립니다.</summary>
public static class FeedList
{
    public static bool CanShow(bool loaded, bool hasMore) => loaded && !hasMore;

    public static bool CanShowPartial(bool loaded, int visibleGroups) => loaded && visibleGroups > 0;
}
