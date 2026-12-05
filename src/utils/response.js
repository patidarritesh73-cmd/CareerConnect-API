
export function sendJson(response, statusCode, data) {

    // Set HTTP status and response headers
    response.writeHead(statusCode, {
        "Content-Type": "application/json"
    });

    // Send JSON response
    response.end(JSON.stringify(data));
}
