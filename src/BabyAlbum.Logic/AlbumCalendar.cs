namespace BabyAlbum.Logic;

public readonly record struct CalendarCell(DateOnly Date, bool InMonth);

public static class AlbumCalendar
{
    public static CalendarCell[] Cells(int year, int month)
    {
        var first = new DateOnly(year, month, 1);
        var start = first.AddDays(-(int)first.DayOfWeek);
        var cells = new CalendarCell[42];
        for (var i = 0; i < cells.Length; i++)
        {
            var date = start.AddDays(i);
            cells[i] = new CalendarCell(date, date.Month == month && date.Year == year);
        }
        return cells;
    }
}
