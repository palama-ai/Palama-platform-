# IndexNow

The production site serves its IndexNow verification key at:

`https://www.palamalab.com/4d6f0a695fb213a6cf9c348e5b2e0074.txt`

After deploying the key file, the production deployment workflow compares the public pages with the last successful production snapshot and submits only added, changed, or removed URLs. Its first successful run submits the current sitemap once.

If the production deployment event is not connected to GitHub Actions, submit the current sitemap manually:

```sh
npm run indexnow
```

For a manual submission, pass only the URLs that were added, updated, or deleted:

```sh
npm run indexnow -- https://www.palamalab.com/news/your-updated-article
```

You can submit multiple changed URLs in one command. The script checks that every URL belongs to `www.palamalab.com`, reads the key from `public/`, and posts to the shared IndexNow endpoint. HTTP 200 and 202 mean the submission was accepted; they do not guarantee that a search engine will crawl or index the pages.
