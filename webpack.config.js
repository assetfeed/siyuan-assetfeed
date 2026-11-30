const path = require("path");
const fs = require("fs");
const webpack = require("webpack");
const {EsbuildPlugin} = require("esbuild-loader");
const MiniCssExtractPlugin = require("mini-css-extract-plugin");
const CopyPlugin = require("copy-webpack-plugin");
const ZipPlugin = require("zip-webpack-plugin");

// Same layout as siyuan-note/plugin-sample (without the kernel plugin): dist/ is zipped into package.zip.
module.exports = (env, argv) => {
    const production = argv.mode === "production";
    const plugins = [
        new MiniCssExtractPlugin({filename: production ? "dist/index.css" : "index.css"}),
    ];
    if (production) {
        plugins.push(
            new webpack.BannerPlugin({banner: () => fs.readFileSync("LICENSE").toString()}),
            new CopyPlugin({
                patterns: [
                    {from: "icon.png", to: "./dist/"},
                    {from: "preview.png", to: "./dist/"},
                    {from: "README*.md", to: "./dist/"},
                    {from: "plugin.json", to: "./dist/"},
                    {from: "src/i18n/", to: "./dist/i18n/"},
                    // Also ship the BCP 47 file names that plugin-sample uses.
                    {from: "src/i18n/en_US.json", to: "./dist/i18n/en.json"},
                    {from: "src/i18n/zh_CN.json", to: "./dist/i18n/zh-CN.json"},
                ],
            }),
            new ZipPlugin({
                filename: "package.zip",
                algorithm: "gzip",
                include: [/dist/],
                pathMapper: (assetPath) => assetPath.replace("dist/", ""),
            }),
        );
    } else {
        plugins.push(new CopyPlugin({patterns: [{from: "src/i18n/", to: "./i18n/"}]}));
    }
    return {
        mode: argv.mode || "development",
        watch: !production,
        devtool: production ? false : "eval-source-map",
        output: {
            filename: "[name].js",
            path: path.resolve(__dirname),
            libraryTarget: "commonjs2",
            library: {type: "commonjs2"},
        },
        externals: {siyuan: "siyuan"},
        entry: {[production ? "dist/index" : "index"]: "./src/index.ts"},
        optimization: {minimize: production, minimizer: [new EsbuildPlugin()]},
        resolve: {extensions: [".ts", ".js", ".json"]},
        module: {
            rules: [
                {
                    test: /\.ts$/,
                    include: [path.resolve(__dirname, "src")],
                    use: [{loader: "esbuild-loader", options: {target: "es6"}}],
                },
                {
                    test: /\.css$/,
                    include: [path.resolve(__dirname, "src")],
                    use: [MiniCssExtractPlugin.loader, "css-loader"],
                },
            ],
        },
        plugins,
    };
};
