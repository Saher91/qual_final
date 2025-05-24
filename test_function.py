def l(s):
    if len(s) >3:
        return True
    else:
        return False

# Add main function to test
if __name__ == "__main__":
    # Read input
    user_input = input().strip()
    result = l(user_input)
    print(result) 