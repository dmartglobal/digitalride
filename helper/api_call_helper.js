const axios = require("axios");
exports.apiCall = async (methodType, fullUrl, body, header, errMethodName)=>{
    try{
        const callApi = await axios({
            method: methodType,
            url: fullUrl,
            data: body,
            headers: header,
        }).catch((error) => {
            console.error('error in ' + errMethodName +'api call: ', error.message);
            throw error;
        });
        return callApi;
    }catch(error){
        console.log('error in' +  errMethodName +' api call: ', error.message);
    }
}