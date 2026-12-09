use serde::Serialize;
use std::collections::HashMap;

#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Repo {
    name: String,
    url: String,
    description: String,
    language: String,
    stars: u64,
}

#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Contribution {
    repo: String,
    stars: u64,
    merged_prs: u64,
}

#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct GithubSignals {
    login: String,
    name: String,
    followers: u64,
    public_repos: u64,

    own_stars: u64,

    top_repos: Vec<Repo>,

    merged_prs_to_others: u64,
    contributions: Vec<Contribution>,
}

pub fn valid_username(u: &str) -> bool {
    !u.is_empty()
        && u.len() <= 39
        && u.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        && !u.starts_with('-')
}

async fn get(
    client: &reqwest::Client,
    base: &str,
    path: &str,
) -> Result<serde_json::Value, String> {
    let res = client
        .get(format!("{base}{path}"))
        .send()
        .await
        .map_err(|_| "Could not reach GitHub.".to_string())?;
    match res.status().as_u16() {
        200 => res.json().await.map_err(|e| e.to_string()),
        404 => Err("No GitHub user with that name.".into()),
        403 | 429 => {
            Err("GitHub's hourly limit for anonymous requests was reached. Try again later.".into())
        }
        s => Err(format!("GitHub returned {s}.")),
    }
}

pub async fn fetch(base: &str, username: &str) -> Result<GithubSignals, String> {
    if !valid_username(username) {
        return Err("That isn't a valid GitHub username.".into());
    }
    let client = reqwest::Client::builder()
        .user_agent("resumiere")
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let user = get(&client, base, &format!("/users/{username}")).await?;
    let repos = get(
        &client,
        base,
        &format!("/users/{username}/repos?per_page=100&type=owner&sort=pushed"),
    )
    .await?;
    let login = user["login"].as_str().unwrap_or(username).to_string();

    let mut own: Vec<Repo> = repos
        .as_array()
        .into_iter()
        .flatten()
        .filter(|r| r["fork"] != true)
        .map(|r| Repo {
            name: r["name"].as_str().unwrap_or_default().into(),
            url: r["html_url"].as_str().unwrap_or_default().into(),
            description: r["description"]
                .as_str()
                .unwrap_or_default()
                .chars()
                .take(200)
                .collect(),
            language: r["language"].as_str().unwrap_or_default().into(),
            stars: r["stargazers_count"].as_u64().unwrap_or(0),
        })
        .collect();
    let own_stars = own.iter().map(|r| r.stars).sum();
    own.sort_by_key(|r| std::cmp::Reverse(r.stars));
    own.truncate(8);

    let prs = get(
        &client,
        base,
        &format!("/search/issues?q=type:pr+is:merged+author:{username}&per_page=100"),
    )
    .await
    .unwrap_or_default();
    let mut by_repo: HashMap<String, u64> = HashMap::new();
    let mut merged = 0;
    for pr in prs["items"].as_array().into_iter().flatten() {
        let repo = pr["repository_url"]
            .as_str()
            .unwrap_or_default()
            .rsplitn(3, '/')
            .take(2)
            .collect::<Vec<_>>();
        if repo.len() < 2 || repo[1].eq_ignore_ascii_case(&login) {
            continue;
        }
        merged += 1;
        *by_repo
            .entry(format!("{}/{}", repo[1], repo[0]))
            .or_default() += 1;
    }
    let mut contributions: Vec<Contribution> = Vec::new();
    let mut ranked: Vec<(String, u64)> = by_repo.into_iter().collect();
    ranked.sort_by_key(|r| std::cmp::Reverse(r.1));
    for (repo, n) in ranked.into_iter().take(6) {
        let stars = get(&client, base, &format!("/repos/{repo}"))
            .await
            .ok()
            .and_then(|r| r["stargazers_count"].as_u64())
            .unwrap_or(0);
        contributions.push(Contribution {
            repo,
            stars,
            merged_prs: n,
        });
    }
    contributions.sort_by_key(|r| std::cmp::Reverse(r.stars));

    Ok(GithubSignals {
        name: user["name"].as_str().unwrap_or_default().into(),
        followers: user["followers"].as_u64().unwrap_or(0),
        public_repos: user["public_repos"].as_u64().unwrap_or(0),
        login,
        own_stars,
        top_repos: own,
        merged_prs_to_others: merged,
        contributions,
    })
}

#[tauri::command]
pub async fn github_signals(username: String) -> Result<GithubSignals, String> {
    fetch(
        "https://api.github.com",
        username.trim().trim_start_matches('@'),
    )
    .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_bad_usernames() {
        assert!(valid_username("octo-cat"));
        assert!(!valid_username("../etc"));
        assert!(!valid_username("a b"));
        assert!(!valid_username("-x"));
    }

    #[tokio::test]
    #[ignore]
    async fn fetches_a_public_profile() {
        let s = fetch("https://api.github.com", "torvalds").await.unwrap();
        assert!(s.own_stars > 1000, "{s:?}");
    }
}
