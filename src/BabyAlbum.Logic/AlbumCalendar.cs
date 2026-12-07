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

        var from = 0;
        while (from < cells.Length && WeekOutside(cells, from)) from += 7;
        var to = cells.Length;
        while (to - from >= 7 && WeekOutside(cells, to - 7)) to -= 7;
        if (from == 0 && to == cells.Length) return cells;
        return cells[from..to];
    }

    private static bool WeekOutside(CalendarCell[] cells, int start)
    {
        for (var i = 0; i < 7; i++)
            if (cells[start + i].InMonth) return false;
        return true;
    }
}
