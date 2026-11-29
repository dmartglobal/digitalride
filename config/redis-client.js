require('dotenv').config();

const redis = require('redis');

const Client = redis.createClient({
    url: process.env.REDIS_CONNECTION_URL,
      socket: {
        connectTimeout: 10000
    }
});

Client.on('connect', () => {
    console.log('Redis connecting...');
});

Client.on('ready', () => {
    console.log('Redis connected successfully!');
});

Client.on('error', (err) => {
    console.error('Redis error:', err.message);
});

//Client.connect();


module.exports = Client;