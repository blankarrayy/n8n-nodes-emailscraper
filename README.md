# n8n-nodes-emailscraper-pro

This is an n8n community node that allows you to scrape websites and extract emails natively within your workflows using lightning-fast HTTP fetching.

**Built by the [Blankarray](https://www.blankarray.com/) team.**

## Features

- **Lightning Fast:** Instantly fetch web pages via native HTTP to extract emails at maximum speed.
- **Deep Crawling:** Spider through internal links on the same domain up to a maximum page limit.
- **Smart Filtering:** Automatically ignores static assets (CSS, JS, images), query strings, and fake/placeholder emails.
- **Detailed Output:** Outputs a deduplicated list of emails, the number of pages crawled, and a detailed map of which emails were found on which specific URLs.

## Installation

You can install this node directly from your n8n UI:
1. Go to **Settings > Community Nodes**.
2. Click **Install**.
3. Enter `n8n-nodes-emailscraper-pro` and click Install.

Alternatively, you can install it manually via npm:
```bash
npm install n8n-nodes-emailscraper-pro
```

## Usage

1. Add the **Email Scraper by Vaar** node to your workflow.
2. Provide the starting **URL**.
3. Toggle **Deep Crawl** and set a **Max Pages** limit if you want the scraper to autonomously navigate the domain and scrape internal pages.


## License

[MIT](LICENSE.md)
