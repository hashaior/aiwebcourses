# אקדמיה לווידאו AI

פלטפורמה למכירת קורסים דיגיטליים בעברית: דף נחיתה, הרשמה, אזור תלמידים ולוח ניהול.

**עדיין לא כלול:** סליקה, וכל מה שתלוי בה (קופונים, קודי שותפים, נתוני מכירות). עד אז מנהל האתר פותח גישה לתלמידים ידנית.

| מסמך | למה הוא משמש |
|---|---|
| [docs/setup.md](docs/setup.md) | חשבונות, עלויות, הקמה, העלאה לאוויר ומינוי מנהל |
| [docs/video.md](docs/video.md) | חיבור Bunny והעלאת סרטונים |
| [docs/architecture.md](docs/architecture.md) | איך המערכת בנויה, למה, ואיך מוסיפים סליקה |

## הרצה מקומית

**בלחיצה כפולה:** `start.bat` ב-Windows או `start.command` ב-Mac. ב-Windows הקובץ מתקין לבד את Node.js ו-Docker אם הם חסרים, וב-Mac הוא פותח את דפי ההורדה. בסיום נפתח http://localhost:3000.

**או ידנית:**

מתקינים פעם אחת: [Node.js](https://nodejs.org) 22 ומעלה, [Git](https://git-scm.com) ו-[Docker Desktop](https://www.docker.com/products/docker-desktop/). Docker צריך לפעול ברקע.

```bash
npm install
```
```bash
npm run setup:local
```
```bash
npm run dev
```

`setup:local` מפעיל Supabase במחשב, יוצר את `.env.local` ומשתמש מנהל: `admin@example.com` עם הסיסמה `local-admin-123`. בפעם הראשונה הוא מוריד כמה קבצים גדולים.

- האתר: http://localhost:3000
- מיילים שהאתר שולח בסביבה המקומית: http://127.0.0.1:54324
- כיבוי: `npx supabase stop`. הנתונים נשמרים.

## בדיקות

| פקודה | מה נבדק | מה צריך לרוץ |
|---|---|---|
| `npm run typecheck` | טיפוסים | כלום |
| `npm test` | מחירים, התקדמות, הפניות, חתימות וידאו | כלום |
| `npm run test:db` | הרשאות הגישה במסד הנתונים | `supabase start`, והפקודה `psql` |
| `npm run test:e2e` | תהליכים שלמים בדפדפן | `supabase start` והאתר. פעם ראשונה: `npm i --no-save playwright && npx playwright install chromium` |

בדיקות הדפדפן יוצרות ומוחקות נתונים, ולכן הן מסרבות לרוץ מול Supabase שאינו מקומי.

## מבנה הקוד

```
app/(site)     דף הבית, עמודי קורס, עמודים משפטיים
app/(auth)     התחברות, הרשמה, איפוס סיסמה
app/(app)      אזור התלמידים והנגן
app/admin      לוח הניהול
app/actions    הפעולות שרצות בשרת
lib            הרשאות, מסד נתונים, וידאו
supabase       סכמה, תוכן לדוגמה ותבניות מייל
tests          בדיקות
```
