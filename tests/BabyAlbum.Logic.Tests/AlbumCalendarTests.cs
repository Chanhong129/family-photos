using BabyAlbum.Logic;

namespace BabyAlbum.Logic.Tests;

public class AlbumCalendarTests
{
    [Fact]
    public void December2026StartsOnTuesday()
    {
        var cells = AlbumCalendar.Cells(2026, 12);
        Assert.Equal(35, cells.Length);
        Assert.Equal(new DateOnly(2026, 11, 29), cells[0].Date);
        Assert.False(cells[0].InMonth);
        Assert.Equal(new DateOnly(2026, 12, 1), cells[2].Date);
        Assert.True(cells[2].InMonth);
        Assert.Equal(new DateOnly(2027, 1, 2), cells[^1].Date);
        Assert.Equal(31, cells.Count(cell => cell.InMonth));
    }

    [Fact]
    public void August2026KeepsSixWeeks()
    {
        var cells = AlbumCalendar.Cells(2026, 8);
        Assert.Equal(42, cells.Length);
        Assert.Equal(new DateOnly(2026, 7, 26), cells[0].Date);
        Assert.Equal(new DateOnly(2026, 9, 5), cells[^1].Date);
        Assert.Equal(31, cells.Count(cell => cell.InMonth));
    }

    [Fact]
    public void February2026StartsOnSunday()
    {
        var cells = AlbumCalendar.Cells(2026, 2);
        Assert.Equal(new DateOnly(2026, 2, 1), cells[0].Date);
        Assert.True(cells[0].InMonth);
        Assert.Equal(28, cells.Count(cell => cell.InMonth));
    }
}
