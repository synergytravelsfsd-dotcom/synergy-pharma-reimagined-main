<?php
header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST");

register_shutdown_function(function () {
  $err = error_get_last();
  if (!$err) {
    return;
  }
  $fatal = [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR];
  if (!in_array($err["type"], $fatal, true)) {
    return;
  }
  if (!headers_sent()) {
    http_response_code(500);
    header("Content-Type: application/json; charset=utf-8");
  }
  echo json_encode(["success" => false, "error" => "Send failed"]);
});

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
  http_response_code(405);
  echo json_encode(["success" => false, "error" => "Method not allowed"]);
  exit;
}

$raw = file_get_contents("php://input");
$data = json_decode($raw, true);
if (!is_array($data)) {
  http_response_code(400);
  echo json_encode(["success" => false, "error" => "Invalid payload"]);
  exit;
}

function s($v, $len = 500) {
  $v = trim(str_replace(["\r", "\n"], " ", strip_tags((string)$v)));
  return substr($v, 0, $len);
}

function smtp_read($fp) {
  $response = "";
  while (!feof($fp)) {
    $line = fgets($fp, 515);
    if ($line === false) {
      break;
    }
    $response .= $line;
    if (isset($line[3]) && $line[3] === " ") {
      break;
    }
  }
  return $response;
}

function smtp_expect($fp, $command, $code) {
  if ($command !== null) {
    fwrite($fp, $command . "\r\n");
  }
  $response = smtp_read($fp);
  return strpos($response, (string)$code) === 0;
}

function smtp_send($to, $subject, $body, $from, $replyTo) {
  $fp = @fsockopen("localhost", 25, $errno, $errstr, 8);
  if (!$fp) {
    $fp = @fsockopen("127.0.0.1", 25, $errno, $errstr, 8);
  }
  if (!$fp) {
    return false;
  }
  stream_set_timeout($fp, 8);
  $ok = smtp_expect($fp, null, 220)
    && smtp_expect($fp, "EHLO synergypharma.com.pk", 250)
    && smtp_expect($fp, "MAIL FROM:<{$from}>", 250)
    && smtp_expect($fp, "RCPT TO:<{$to}>", 250)
    && smtp_expect($fp, "DATA", 354);
  if ($ok) {
    $safeBody = preg_replace("/^\./m", "..", str_replace(["\r\n", "\r"], "\n", $body));
    $safeBody = str_replace("\n", "\r\n", $safeBody);
    $payload = "From: {$from}\r\n"
      . "To: {$to}\r\n"
      . "Reply-To: {$replyTo}\r\n"
      . "Subject: {$subject}\r\n"
      . "MIME-Version: 1.0\r\n"
      . "Content-Type: text/plain; charset=UTF-8\r\n"
      . "Content-Transfer-Encoding: 8bit\r\n"
      . "\r\n"
      . $safeBody
      . "\r\n.";
    $ok = smtp_expect($fp, $payload, 250);
  }
  smtp_expect($fp, "QUIT", 221);
  fclose($fp);
  return $ok;
}

function sendmail_send($to, $subject, $body, $from, $replyTo) {
  $binary = "/usr/sbin/sendmail";
  if (!is_executable($binary) || !function_exists("proc_open")) {
    return false;
  }
  $message = "From: {$from}\r\n"
    . "To: {$to}\r\n"
    . "Reply-To: {$replyTo}\r\n"
    . "Subject: {$subject}\r\n"
    . "MIME-Version: 1.0\r\n"
    . "Content-Type: text/plain; charset=UTF-8\r\n"
    . "Content-Transfer-Encoding: 8bit\r\n"
    . "\r\n"
    . $body;
  $descriptors = [
    0 => ["pipe", "r"],
    1 => ["pipe", "w"],
    2 => ["pipe", "w"],
  ];
  $process = @proc_open([$binary, "-t", "-i", "-f", $from], $descriptors, $pipes);
  if (!is_resource($process)) {
    return false;
  }
  fwrite($pipes[0], $message);
  fclose($pipes[0]);
  fclose($pipes[1]);
  fclose($pipes[2]);
  return proc_close($process) === 0;
}

function send_site_mail($to, $subject, $body, $from, $replyTo) {
  if (sendmail_send($to, $subject, $body, $from, $replyTo)) {
    return true;
  }
  if (smtp_send($to, $subject, $body, $from, $replyTo)) {
    return true;
  }
  $headers = "From: {$from}\r\n"
    . "Reply-To: {$replyTo}\r\n"
    . "MIME-Version: 1.0\r\n"
    . "Content-Type: text/plain; charset=UTF-8\r\n"
    . "Content-Transfer-Encoding: 8bit";
  if (!function_exists("mail")) {
    return false;
  }
  try {
    return (bool) @mail($to, $subject, $body, $headers, "-f" . $from);
  } catch (Throwable $e) {
    return false;
  }
}

function store_inquiry($record) {
  $dir = __DIR__ . "/api/farm-club/data";
  if (!is_dir($dir) || !is_writable($dir)) {
    return;
  }
  $line = json_encode($record, JSON_UNESCAPED_UNICODE) . "\n";
  @file_put_contents($dir . "/contact-messages.jsonl", $line, FILE_APPEND | LOCK_EX);
}

$name = s($data["name"] ?? "", 200);
$email = filter_var($data["email"] ?? "", FILTER_VALIDATE_EMAIL);
$company = s($data["company"] ?? "", 200);
$phone = s($data["phone"] ?? "", 50);
$subject = s($data["subject"] ?? "", 200);
$message = s($data["message"] ?? "", 5000);
if ($name === "" || !$email || $subject === "" || $message === "") {
  http_response_code(422);
  echo json_encode(["success" => false, "error" => "Missing required fields"]);
  exit;
}

$to = "info@synergypharma.com.pk";
$siteFrom = "info@synergypharma.com.pk";
$mailSubject = "Contact Form: " . $subject;
$body = "Name: {$name}\nEmail: {$email}\nCompany: {$company}\nPhone: {$phone}\n\nMessage:\n{$message}\n";

store_inquiry([
  "received_at" => gmdate("c"),
  "name" => $name,
  "email" => $email,
  "company" => $company,
  "phone" => $phone,
  "subject" => $subject,
  "message" => $message,
]);

try {
  $ok = send_site_mail($to, $mailSubject, $body, $siteFrom, $email);
} catch (Throwable $e) {
  $ok = false;
}

if ($ok) {
  $replySubject = "Welcome to Synergy Pharma";
  $replyBody = "🌿 Welcome to Synergy Pharma – Empowering Animal Health with Innovation! 🌿\n\n"
    . "At Synergy Pharma, we blend the power of Artificial Intelligence with your farm’s existing data to provide free actionable insights for better animal health management.\n\n"
    . "We proudly offer:\n"
    . "✅ Locally Sourced Antibiotics – Quality products tailored for the region\n"
    . "✅ Premium Nutritional Supplements & Feed Additives – Imported from France, Italy, Portugal, and the Netherlands\n"
    . "✅ Biosecurity Solutions – Safeguarding your livestock from threats\n"
    . "✅ Private Label Services – Build your brand with trusted formulations\n\n"
    . "Partner with us for expert guidance, top-tier products, and smarter farm management. Let’s work together for healthier livestock and thriving farms.\n\n"
    . "Your Success, Our Commitment!\n\n"
    . "📞 Contact Us Today!\n"
    . "📧 03007672221\n"
    . "🌐 www.synergypharma.com.pk\n";
  try {
    send_site_mail($email, $replySubject, $replyBody, $siteFrom, $siteFrom);
  } catch (Throwable $e) {
    // The office copy is the required delivery.
  }
  echo json_encode(["success" => true]);
  exit;
}

http_response_code(500);
echo json_encode(["success" => false, "error" => "Send failed"]);
