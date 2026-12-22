using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class UniqueEmailAndUsername : Migration
    {
        // One account per email and username, ignoring capitals. The app checks this too, but
        // simultaneous sign-ups could slip past it. If duplicates already exist the rule is
        // skipped, so the server still starts; remove them and create the index by hand.
        private static string MakeUnique(string column) => $@"
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM ""Users"" GROUP BY lower(""{column}"") HAVING count(*) > 1) THEN
    RAISE WARNING 'Users.{column} has duplicates; unique index not created';
  ELSE
    DROP INDEX IF EXISTS ""IX_Users_{column}_Lower"";
    CREATE UNIQUE INDEX ""IX_Users_{column}_Lower"" ON ""Users"" (lower(""{column}""));
  END IF;
END $$;";

        private static string MakePlain(string column) => $@"
DROP INDEX IF EXISTS ""IX_Users_{column}_Lower"";
CREATE INDEX ""IX_Users_{column}_Lower"" ON ""Users"" (lower(""{column}""));";

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(MakeUnique("Email"));
            migrationBuilder.Sql(MakeUnique("Username"));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(MakePlain("Email"));
            migrationBuilder.Sql(MakePlain("Username"));
        }
    }
}
