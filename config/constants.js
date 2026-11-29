let Globals = {
    'app_name'          : process.env.APP_NAME,
    // 'base_url'          : 'http://192.168.1.127/projects/digitalride/',
    'base_url'          : process.env.BASE_URL,
    'port_base_url'     : process.env.BASE_URL,
    'local_url'         : process.env.LOCAL_URL,
    

    'upload_url'        : process.env.UPLOAD_URL,
    'customer_image'    : process.env.CUSTOMER_IMAGE,
    'driver_image'      : process.env.DRIVER_IMAGE,
    'document_image'    : process.env.DOCUMENT_IMAGE,
    'promocode_document_image'    : process.env.PROMOCODE_DOCUMENT_IMAGE,
    'vehicle_image'     : process.env.VEHICLE_IMAGE,
    'path_image'     : process.env.PATH_IMAGE,
    'home_page_promotions_path_image'     : process.env.HOME_PAGE_PROMOTIONS_PATH_IMAGE,
    'selected_image'    : process.env.SELECTED_IMAGE,
    'unselected_image'  : process.env.UNSELECTED_IMAGE,
    'corporate_parcel'    : process.env.CORPORATE_PARCEL,
    'login_user_id'     : process.env.LOGIN_USER_ID,

    'bucket_key'       : process.env.BUCKET_KEY,
    'bucket_secret'     : process.env.BUCKET_SECRET,
    'bucket_name'       : process.env.BUCKET_NAME,

    'pickup_marker'     : process.env.PICKUP_MARKER,
    'dropoff_marker'    : process.env.DROPOFF_MARKER,

    'key'               : process.env.KEY,
    'iv'                : process.env.IV,
    'api_key'           :  process.env.API_KEY,
    'google_api_key'    : process.env.GOOGLE_API_KEY,
    'push_key'          : process.env.PUSH_KEY,
    'p8_name'           : process.env.P8_NAME,
    "per_page"          : process.env.PER_PAGE,
    "near_distance"     : process.env.NEAR_DISTANCE,

    'key_id'            : process.env.KEY_ID,
    'team_id'           : process.env.TEAM_ID,
    'driver_bundle_id'  : process.env.DRIVER_BUNDLE_ID,
    'customer_bundle_id': process.env.CUSTOMER_BUNDLE_ID,
    'gcm'               : process.env.GCM,
    'email_pass'        : process.env.EMAIL_PASS,
    'smpt_email'        : process.env.SMPT_EMAIL,
    'from_email'       : process.env.FROM_EMAIL,
    'smtp_password'     : process.env.SMTP_PASSWORD,
    'per_page'         : process.env.PER_PAGE,
    'admin_email'       : process.env.ADMIN_EMAIL,
}

module.exports = Globals;


