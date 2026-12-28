# scribbl

An open source blog platform for long-form writing, where a post can be a plain page or a scrapbook.

**[Live site](https://blog-platform-one-coral.vercel.app)** · [Full docs](scribbl/README.md) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

![A scrapbook post with photos, tape, a sticky note and cut-out letters](docs/screenshots/scrapbook.png)

## What it does

- **Scrapbook pages:** drag photos, washi tape, pins, sticky notes, cut-out letters and stickers anywhere on lined, grid, dotted, kraft or blank paper.
- **Plain pages:** Markdown with a live preview, autosave and private drafts.
- **A chronological feed:** no likes, follower counts, ads or ranking.
- **Threaded comments,** profiles and categories.
- **Two ways to host:** SQLite and local files, or Postgres and Vercel Blob.

| Editor | Feed |
| --- | --- |
| ![The scrapbook editor](docs/screenshots/editor.png) | ![The feed of posts](docs/screenshots/feed.png) |

## Run it locally

You need Node.js 22.

```bash
git clone https://github.com/sruthikshailesh/blog_platform.git
cd blog_platform/scribbl
npm install
cp .env.example .env    # then set SESSION_SECRET to a long random string
npm run seed            # optional demo data; wipes the local database first
npm start               # http://127.0.0.1:3000
```

Run the tests with `npm test`. Demo accounts, environment variables, the API and deployment steps are in the [full docs](scribbl/README.md).

## What's in this repo

| Folder | What it is |
| --- | --- |
| [`scribbl/`](scribbl) | The app. The live site runs from here. |
| [`blog-platform/`](blog-platform) | An earlier version, no longer developed. |

Built with Node.js, Express, EJS and plain JavaScript, with no frontend framework or build step.

## Contributing

Bug reports and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [open issues](https://github.com/sruthikshailesh/blog_platform/issues).
