namespace backend.DTOs
{
    public class TrendingTagDto
    {
        public string Tag { get; set; } = string.Empty;
        public int PostCount { get; set; }
        public int PeopleCount { get; set; }
    }
}
