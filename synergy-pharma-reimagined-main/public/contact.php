<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST");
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
$to = "synergypharmafsd@gmail.com";
$siteFrom = "info@synergypharma.com.pk";
$mailSubject = "Contact Form: " . $subject;
$body = "Name: {$name}\nEmail: {$email}\nCompany: {$company}\nPhone: {$phone}\n\nMessage:\n{$message}\n";
$headers = "From: {$siteFrom}\r\nReply-To: {$email}\r\nX-Mailer: PHP/" . phpversion();
$ok = @mail($to, $mailSubject, $body, $headers);
// Auto-reply to sender
$replySubject = "Welcome to Synergy Pharma";
$replyBody = "🌿 Welcome to Synergy Pharma – Empowering Animal Health with Innovation! 🌿\n\n".
"At Synergy Pharma, we blend the power of Artificial Intelligence with your farm’s existing data to provide free actionable insights for better animal health management.\n\n".
"We proudly offer:\n".
"✅ Locally Sourced Antibiotics – Quality products tailored for the region\n".
"✅ Premium Nutritional Supplements & Feed Additives – Imported from France, Italy, Portugal, and the Netherlands\n".
"✅ Biosecurity Solutions – Safeguarding your livestock from threats\n".
"✅ Private Label Services – Build your brand with trusted formulations\n\n".
"Partner with us for expert guidance, top-tier products, and smarter farm management. Let’s work together for healthier livestock and thriving farms.\n\n".
"Your Success, Our Commitment!\n\n".
"📞 Contact Us Today!\n".
"📧 03007672221\n".
"🌐 www.synergypharma.com.pk\n";
$replyHeaders = "From: {$siteFrom}\r\nX-Mailer: PHP/" . phpversion();
@mail($email, $replySubject, $replyBody, $replyHeaders);
if ($ok) {
  echo json_encode(["success" => true]);
} else {
  http_response_code(500);
  echo json_encode(["success" => false, "error" => "Send failed"]);
}
