namespace BabyAlbum.Logic;

/// <summary>
/// 사진 순서 칸에서 손가락이 가리키는 틈과, 손을 뗐을 때의 새 순서입니다.
/// 틈 번호는 0(맨 앞)부터 사진 수(맨 뒤)까지입니다.
/// </summary>
public static class ReorderSlots
{
    public static int Gap(IReadOnlyList<double> centers, double pointerX)
    {
        for (var i = 0; i < centers.Count; i++)
        {
            if (pointerX < centers[i]) return i;
        }
        return centers.Count;
    }

    public static IReadOnlyList<T>? Move<T>(IReadOnlyList<T> items, int from, int gap)
    {
        if (from < 0 || from >= items.Count) return null;
        if (gap < 0 || gap > items.Count) return null;
        if (gap == from || gap == from + 1) return null;
        var next = items.ToList();
        var item = next[from];
        next.RemoveAt(from);
        var dest = gap > from ? gap - 1 : gap;
        next.Insert(dest, item);
        return next;
    }
}
