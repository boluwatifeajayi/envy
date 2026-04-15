const { JWT_SECRET, NODE_ENV } = process.env;
const region = process.env["AWS_REGION"];
const missing = process.env.SOME_UNDECLARED_VAR;
