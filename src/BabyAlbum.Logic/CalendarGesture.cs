namespace BabyAlbum.Logic;

/// <summary>
/// 달력에서 날짜 탭과 월 스와이프를 가릅니다.
/// 손가락이 조금 흔들려도 탭으로 보고, 가로로 민 뒤에만 클릭을 날짜 선택에 쓰지 않습니다.
/// </summary>
public static class CalendarGesture
{
    /// <summary>
    /// 이보다 덜 움직이면 탭입니다.
    /// 8px는 실제 손가락 탭에서 자주 넘어가, 날짜가 여러 번 눌러야 골라졌습니다.
    /// </summary>
    public const double TapSlopPx = 18;

    public const double MonthSwipeMinPx = 64;
    public const double MonthSwipeWidthRatio = 0.22;

    public static bool IsWithinTapSlop(double dx, double dy)
        => Math.Abs(dx) < TapSlopPx && Math.Abs(dy) < TapSlopPx;

    public static bool IsVerticalScroll(double dx, double dy)
        => !IsWithinTapSlop(dx, dy) && Math.Abs(dy) > Math.Abs(dx);

    public static bool IsHorizontalDrag(double dx, double dy)
        => !IsWithinTapSlop(dx, dy) && Math.Abs(dx) >= Math.Abs(dy);

    public static double MonthSwipeThreshold(double width)
        => Math.Max(MonthSwipeMinPx, width * MonthSwipeWidthRatio);

    public static bool ShouldChangeMonth(double dx, double width)
        => Math.Abs(dx) >= MonthSwipeThreshold(width);

    /// <summary>가로로 잠긴 제스처의 클릭은 날짜를 고르거나 피드를 열지 않습니다.</summary>
    public static bool ShouldSuppressClick(bool lockedHorizontal) => lockedHorizontal;

    /// <summary>
    /// 스와이프 뒤에는 클릭이 오지 않는 경우가 많습니다.
    /// 다음 포인터다운은 새 탭이므로, 남아 있는 클릭 무시 표시를 지웁니다.
    /// </summary>
    public static bool ClearSuppressOnNewPointer => true;
}
