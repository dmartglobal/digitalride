var mysql = require('mysql');

// var con  = mysql.createPool({
//   connectionLimit : 10,
//   host            : 'test-DigitalRide-database.cyzyukfjnqvu.eu-west-2.rds.amazonaws.com',
//   user            : 'admin',
//   password        : 'mqVR65544!!LTRm6vrq6',
//   database        : 'digitalridemain'
// });
// var con  = mysql.createPool({
//   connectionLimit : 10,
//   host            : 'test-DigitalRide-database.cyzyukfjnqvu.eu-west-2.rds.amazonaws.com',
//   user            : 'admin',
//   password        : '8Fpq8HrMwT3tA7NnmrEb',
//   database        : 'digitalridemain'
// });
var con  = mysql.createPool({
  connectionLimit : 10,
//  host            : 'digitalrideidfr.cyzyukfjnqvu.eu-west-2.rds.amazonaws.com',
  host: 'localhost',
  user:'root',
  //user            : 'digitalrideroot',
 // password        : '4Z-de_509-Y}uP6',
    password        : '123456',
  database        : 'digitalridemain'
});

module.exports = con;