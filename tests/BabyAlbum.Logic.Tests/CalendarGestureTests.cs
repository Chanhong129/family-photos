using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class CalendarGestureTests
{
    [Fact]
    public void FingerJitterWithinEighteenPixelsIsStillATap()
    {
        Assert.True(CalendarGesture.IsWithinTapSlop(0, 0));
        Assert.True(CalendarGesture.IsWithinTapSlop(12, 2));
        Assert.True(CalendarGesture.IsWithinTapSlop(-17.9, 4));
        Assert.False(CalendarGesture.IsHorizontalDrag(12, 2));
        Assert.False(CalendarGesture.ShouldSuppressClick(false));
    }

    [Fact]
    public void HorizontalMovePastSlopIsADragThatSuppressesTheClick()
    {
        Assert.True(CalendarGesture.IsHorizontalDrag(24, 3));
        Assert.True(CalendarGesture.IsHorizontalDrag(-40, 10));
        Assert.True(CalendarGesture.ShouldSuppressClick(true));
        Assert.False(CalendarGesture.IsVerticalScroll(24, 3));
    }

    [Fact]
    public void VerticalMovePastSlopIsAScrollNotAMonthSwipe()
    {
        Assert.True(CalendarGesture.IsVerticalScroll(4, 30));
        Assert.False(CalendarGesture.IsHorizontalDrag(4, 30));
        Assert.False(CalendarGesture.ShouldChangeMonth(4, 380));
    }

    [Fact]
    public void MonthChangesOnlyAfterALongEnoughHorizontalSwipe()
    {
        Assert.False(CalendarGesture.ShouldChangeMonth(40, 380));
        Assert.False(CalendarGesture.ShouldChangeMonth(80, 380));
        Assert.True(CalendarGesture.ShouldChangeMonth(84, 380));
        Assert.True(CalendarGesture.ShouldChangeMonth(-90, 380));
        Assert.Equal(64, CalendarGesture.MonthSwipeThreshold(200));
        Assert.Equal(83.6, CalendarGesture.MonthSwipeThreshold(380), 3);
    }

    [Fact]
    public void NextPointerDownClearsASwipeClickThatNeverArrived()
    {
        Assert.True(CalendarGesture.ClearSuppressOnNewPointer);
    }
}
