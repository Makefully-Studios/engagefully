/* global __dirname, module, require */
const path = require('path');

module.exports = (env) => ({
    stats: 'errors-only',
    mode: env.dev ? 'development' : 'production',
    devServer: {
        static: path.join(__dirname, 'static')
    },
    entry: {
        engagefully: path.join(__dirname, 'src/index.js')
    },
    output: {
        path: path.join(__dirname, 'lib')
    },
    module: {
        rules: [
            {
                test: /\.js$/,
                exclude: /node_modules/,
                use: {
                    loader: 'babel-loader'
                }
            }
        ]
    }
});
