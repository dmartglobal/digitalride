require('dotenv').config();
var port = process.env.PORT || 7071;
var express = require('express');
var path = require('path');
var favicon = require('serve-favicon');
var cookieParser = require('cookie-parser');
var randomstring = require("randomstring");
var datetime = require('node-datetime');
var dateFormat = require('dateformat');
var bodyParser = require('body-parser');
var cron = require('node-cron');
var globals = require('./config/constants');
const cors = require('cors');

//const Client = require('./config/redis');
const Client = require('./config/redis-client');

/* Token Check */
var common = require('./config/common');

/* Language File Load */
const localizify = require('localizify');
const en = require('./languages/en.json');
const bn = require('./languages/bn.json');
const tm = require('./languages/tm.json');

/* Load model */
var driver = require('./modules/v1/Driver/route');
var customer = require('./modules/v1/Customer/route');
var parcel = require('./modules/v1/Parcel/route');
var bus_coach = require('./modules/v1/Bus_coach/route');
var api_doc = require('./modules/v1/Api_document/route');
const IBBLPaymentGateway = require('./modules/v1/Payement_gateway/IBBL/route');
const BkashPaymentGateway = require('./modules/v1/Payement_gateway/Bkash_b2c/route');
const CAMPAIGNGateWay = require('./modules/v1/Campaign/route');
const CachingService = require('./modules/v1/Caching_service/route');
const ReferralBonus = require('./modules/v1/Referrel_bonus/route');

/*  CRON or JOB SCHEDULER (RUN IN EVERY GIVEN TIME)
 ┌────────────── second (optional)  0-59
 │ ┌──────────── minute             0-59
 │ │ ┌────────── hour               0-23
 │ │ │ ┌──────── day of month       1-31
 │ │ │ │ ┌────── month              1-12 or name
 │ │ │ │ │ ┌──── day of week        0-7 or name (0 or 7 are sunday)
 * * * * * *    */
if (process.env.ENABLE_SCHEDULED_JOBS === 'true') {
  cron.schedule('59 * * * * *', function(){
    common.later_ride_request_cron(function(res){  });
    //common.driver_break_time_check_cron(function(res){ });
  });

  console.log('Scheduled jobs enabled');
} else {
  console.log('Scheduled jobs disabled');
}

app = express();
app.use(cors());

app.use(express.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.text());

app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
/* set localization */
localizify.add('en', en).add('bn', bn).add('tm', tm); 


app.use((request, response, next) => {
  const lang = localizify.detectLocale(request.headers['accept-language']) || "en";
  
  localizify.setLocale(lang);
  next();    
});

app.use('/api/v1/api_document/',api_doc);
app.use('/api/v1/redis/', CachingService);
app.use(common.validate_token);

app.use('/api/v1/driver/',driver);
app.use('/api/v1/customer/',customer);
app.use('/api/v1/bus_coach/',bus_coach);
app.use('/api/v1/parcel/', parcel);
app.use('/api/v1/referral-bonus/', ReferralBonus);
app.use('/',IBBLPaymentGateway);
app.use('/api/v1/bkash-payment/',BkashPaymentGateway);
app.use('/api/v1/campaign/', CAMPAIGNGateWay);

// catch 404 and forward to error handler
app.use(function(req, res, next) 
{
  var err = new Error('Not Found');
  err.status = 404;
  next();
});


// 404 Handler
app.use(function (req, res, next) {

    const err = new Error('Not Found');

    err.status = 404;

    next(err);

});


// Error Handler
app.use(function (err, req, res, next) {

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal Server Error'
    });

});
// Start Application
async function startServer() {

    try {

        console.log('Connecting to Redis...');

        // Connect Redis
        if (!Client.isOpen) {
            await Client.connect();
        }

        console.log('Redis connected successfully!');

        // Start Express Server
        const server = app.listen(port, () => {

            console.log('Server connected with port: ' + port);

        });

        // Graceful Shutdown
        const shutdown = async () => {

            console.log('Shutting down server...');

            server.close(async () => {

                try {

                    if (Client.isOpen) {
                        await Client.quit();
                    }

                    console.log('Redis disconnected successfully');

                    process.exit(0);

                } catch (error) {

                    console.error('Shutdown error:', error);

                    process.exit(1);

                }

            });

        };

        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);

        process.on('unhandledRejection', (reason, promise) => {
              console.error('UNHANDLED PROMISE REJECTION:');
                     console.error(reason);
                    console.error(reason?.stack);
                  });

    } catch (error) {

        console.error('Application startup failed:', error);

        if (Client.isOpen) {
            await Client.quit().catch(() => {});
        }

        process.exit(1);

    }

}


// Run Application
startServer();




//app.listen(port);
//console.log("Server connected with port: "+port);




