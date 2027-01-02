package mr.cjd.site.clubimport;

/** Les quatre classeurs du club. */
enum Workbook {
    MEMBERS("Adhesions"),
    DUES("Versements"),
    INCOMES("Entrees"),
    EXPENSES("Sorties");

    final String fileName;

    Workbook(String fileName) {
        this.fileName = fileName;
    }

    static Workbook named(String fileName) {
        for (var workbook : values()) {
            if (workbook.fileName.equalsIgnoreCase(fileName)) {
                return workbook;
            }
        }
        return null;
    }
}
