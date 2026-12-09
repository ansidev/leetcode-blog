func numberOfWays(startPos int, endPos int, k int) int {
	const mod = 1e9 + 7
	dp := [1001][1001]int{}
	for i := 1; i <= 1000; i++ {
		dp[i][i] = 1
		for j := 0; j < i; j++ {
			dp[i][j] = (dp[i-1][abs(j-1)] + dp[i-1][j+1]) % mod
		}
	}

	return dp[k][abs(startPos-endPos)]
}

func abs(x int) int {
	if x >= 0 {
		return x
	}

	return -x
}
