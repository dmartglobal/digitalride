require('dotenv').config();

var mysql = require('mysql');

const requiredVariables = [
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_NAME'
];

for (const key of requiredVariables) {
    if (!process.env[key]?.trim()) {
        throw new Error(
            `Missing required database configuration: ${key}`
        );
    }
}

const port = Number(process.env.DB_PORT || 3306);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid DB_PORT configuration');
}

var con = mysql.createPool({
    connectionLimit: 10,
    host: process.env.DB_HOST,
    port: port,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

module.exports = con;
