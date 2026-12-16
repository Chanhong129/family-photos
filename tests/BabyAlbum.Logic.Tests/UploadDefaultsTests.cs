using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class UploadDefaultsTests
{
    private const string Today = "2026-12-13";
    private const string Picked = "2026-11-26";

    [Fact]
    public void CalendarWithASelectedDayTurnsCaptureDateOff()
    {
        var choice = UploadDefaults.For("/", Picked, Today);
        Assert.False(choice.UseCaptureDate);
        Assert.Equal(Picked, choice.ManualDate);

        var again = UploadDefaults.For("/?month=2026-12", Picked, Today);
        Assert.False(again.UseCaptureDate);
        Assert.Equal(Picked, again.ManualDate);
        var reopened = UploadDefaults.For("/upload", Picked, Today);
        Assert.False(reopened.UseCaptureDate);
        Assert.Equal(Picked, reopened.ManualDate);
    }

    [Fact]
    public void FeedGridAndAnEmptyCalendarTurnCaptureDateOn()
    {
        Assert.True(UploadDefaults.For("/feed", Picked, Today).UseCaptureDate);
        Assert.True(UploadDefaults.For("/grid", Picked, Today).UseCaptureDate);
        Assert.True(UploadDefaults.For("/", null, Today).UseCaptureDate);
        Assert.Equal(Today, UploadDefaults.For("/feed", null, Today).ManualDate);
        Assert.Equal(Today, UploadDefaults.For("/", null, Today).ManualDate);
    }

    [Fact]
    public void CaptureDateFallsBackWhenExifIsMissing()
    {
        Assert.Equal("2026-11-02", UploadDefaults.Effective("2026-11-02", true, "2026-12-01", Today));
        Assert.Equal("2026-12-01", UploadDefaults.Effective(null, true, "2026-12-01", Today));
        Assert.Equal("2026-12-01", UploadDefaults.Effective("2026-11-02", false, "2026-12-01", Today));
        Assert.Equal(Today, UploadDefaults.Effective(null, true, null, Today));
    }
}
