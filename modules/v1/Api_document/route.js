var express = require('express');
var bodyParser = require('body-parser');
var multiparty = require('multiparty');
var multer  =   require('multer');  
var path = require('path');
var common = require('../../../config/common');
var globals = require('../../../config/constants');
const { t } = require('localizify');
var customer_model = require('../Customer/customer_model');
app = express();
var router = express.Router();
  //set the template engine ejs
  app.set('view engine', 'ejs')
  router.get('/api_docs', (req, res) => {
    //res.render(path.join(__dirname+'/view/new_api_doc.ejs'), { globals: globals })
    res.render(path.join(__dirname+'/view/new_api_doc.ejs'), { globals: globals })
  })
  router.get('/code', (req, res) => {
    res.render(path.join(__dirname+'/view/reference_code.ejs'), { globals: globals })
  })
    router.get('/user_list', (req, res) => {
    res.set('Cache-Control', 'no-store');

    if (process.env.ENABLE_DEV_USER_LIST !== 'true') {
      return res.status(403).send(
        'Developer user list is disabled.'
      );
    }

    customer_model.api_user_list(function(err, response) {
      if (err) {
        return res.status(500).send(
          'Unable to load developer user list.'
        );
      }

      return res.render(
        path.join(__dirname + '/view/user_list.ejs'),
        { data: response }
      );
    });
  });
module.exports = router;