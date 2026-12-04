# AssetFeed AI Text Check

Checks the selected text, or the current document if nothing is selected, with the AssetFeed AI detector. A dialog shows the AI-written share and the segments the detector flagged.

## Use

1. Create an API key at [assetfeed.com/api-keys](https://assetfeed.com/api-keys?utm_source=siyuan-assetfeed&utm_medium=readme) and paste it into the plugin settings.
2. Select some text, or put the cursor in a document, and run **Check for AI text** from the command palette. The same item is in the block menu and in the editor context menu.
3. The dialog shows the AI-written share, the verdict, the number of words checked and the flagged segments.

The detector reads English text only and needs at least 50 words. The plugin tells you before sending anything if the text is too short or clearly not English. The result is a probabilistic estimate, not proof.

Without an API key you can paste text into the free check in the browser: [assetfeed.com/ai-content-detector](https://assetfeed.com/ai-content-detector?utm_source=siyuan-assetfeed&utm_medium=readme).

## Network use and privacy

- The text you check is sent to `https://api.assetfeed.com/api/v1/ai-detector/checks`. Nothing is sent until you run the command, and nothing else is sent anywhere.
- An API key is required. It is saved unencrypted in the plugin's data file in your workspace and sent as a bearer token with each check. The plugin never logs it.
- Checks made with an API key are not stored and are not used for training, see the [inference data policy](https://assetfeed.com/inference-data-policy?utm_source=siyuan-assetfeed&utm_medium=readme).
- Each check uses credits. A text that can't be scored, such as one that is too short or not in English, is not charged. The free plan has 100 credits a month. See [assetfeed.com/pricing](https://assetfeed.com/pricing?utm_source=siyuan-assetfeed&utm_medium=readme).

## Install

Open Settings, then Marketplace, then Plugins, and search for "AssetFeed AI Text Check". To install by hand, unpack `package.zip` from a release into `<workspace>/data/plugins/siyuan-assetfeed/`.

## Develop

`npm install`, `npm run build` (writes `package.zip`), `npm test`.

## License

MIT. Made by [AssetFeed](https://assetfeed.com?utm_source=siyuan-assetfeed&utm_medium=readme).
