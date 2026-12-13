namespace BabyAlbum.Logic;

/// <summary>
/// 그래프의 빈 곳을 눌러도 그 가로 위치에 가장 가까운 기록을 고릅니다.
/// </summary>
public static class GrowthPick
{
    public static int Nearest(IReadOnlyList<double> xs, double x)
    {
        if (xs.Count == 0) return -1;
        var best = 0;
        var gap = Math.Abs(xs[0] - x);
        for (var i = 1; i < xs.Count; i++)
        {
            var distance = Math.Abs(xs[i] - x);
            if (distance < gap)
            {
                gap = distance;
                best = i;
            }
        }
        return best;
    }
}
