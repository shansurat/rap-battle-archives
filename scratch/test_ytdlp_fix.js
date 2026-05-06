const { exec } = require("child_process");
const { promisify } = require("util");

const execAsync = promisify(exec);

async function testYtDlp() {
  const youtubeId = "7sDVqDsw5vc";
  const tempFilePath = `/tmp/${youtubeId}_test.mp3`;
  try {
    console.log(`Downloading audio for ${youtubeId}...`);
    // Try forcing different clients and avoiding nsig issues if possible
    // We also use --no-playlist to be safe
    const { stdout, stderr } = await execAsync(`yt-dlp -x --audio-format mp3 -o "${tempFilePath}" "https://www.youtube.com/watch?v=${youtubeId}" --extractor-args "youtube:player_client=android,web" --no-playlist --force-overwrites`);
    console.log("Success!");
    console.log("Stdout:", stdout);
  } catch (err) {
    console.error("Error:", err.message);
  }
}

testYtDlp();
