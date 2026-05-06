const { exec } = require("child_process");
const { promisify } = require("util");

const execAsync = promisify(exec);

async function testYtDlp() {
  const youtubeId = "dQw4w9WgXcQ";
  try {
    console.log(`Extracting audio URL for ${youtubeId}...`);
    // Try to get a direct URL for m4a format
    const { stdout, stderr } = await execAsync(`yt-dlp -g -f "140" "https://www.youtube.com/watch?v=${youtubeId}"`);
    console.log("Audio URL:", stdout.trim());
    if (stderr) console.log("Stderr:", stderr);
  } catch (err) {
    console.error("Error:", err.message);
  }
}

testYtDlp();
