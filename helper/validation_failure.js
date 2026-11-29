const common = require("../config/common");

exports.validationFailure = (v, res) => {
    const Validator_errors = v.getErrors();
    for (let key in Validator_errors) {
        error = Validator_errors[key][0];
        break;
    }
    let response_data = {
        code: '0',
        message: error
    };
    common.encryption(response_data,function(responseData){
        res.status(200);
        res.json(responseData);
    })
};
