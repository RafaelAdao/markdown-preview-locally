use clap::Parser;
use std::path::PathBuf;

#[derive(Parser, Debug)]
#[command(
    name = "mdpreview",
    about = "GitHub-style local markdown preview with live reload"
)]
pub struct Cli {
    /// Path to a .md file or directory (defaults to current directory)
    pub path: Option<PathBuf>,

    /// TCP port to listen on (default: auto-select 3000–3009)
    #[arg(short = 'p', long, value_parser = clap::value_parser!(u16).range(1..))]
    pub port: Option<u16>,
}
