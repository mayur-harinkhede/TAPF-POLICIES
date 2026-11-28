"""
Generate Realistic Test Policies in test_policies/
Creates 3 official, realistic corporate policy documents:
1. HR-POL-001: Leave and Attendance Policy
2. IT-POL-001: IT Security and Remote Work Policy
3. FIN-POL-001: Travel and Expense Reimbursement Policy
"""

import os
import pymupdf

TEST_POLICIES_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "test_policies")
os.makedirs(TEST_POLICIES_DIR, exist_ok=True)

def create_leave_policy():
    pdf_path = os.path.join(TEST_POLICIES_DIR, "HR-POL-001_Leave_and_Attendance_Policy.pdf")
    doc = pymupdf.open()

    # Page 1
    page1 = doc.new_page()
    page1.insert_text((50, 45), "TAPF CORPORATION | CORPORATE POLICY MANUAL", fontsize=9, fontname="helv", color=(0.4, 0.4, 0.4))
    page1.insert_text((50, 65), "Leave and Attendance Policy", fontsize=16, fontname="helv", color=(0.1, 0.2, 0.5))
    page1.insert_text((50, 82), "Policy Code: HR-POL-001 | Version: 2.0 | Department: Human Resources | Effective: Jan 1, 2024", fontsize=9, fontname="helv", color=(0.3, 0.3, 0.3))
    page1.draw_line((50, 90), (550, 90), color=(0.2, 0.4, 0.8), width=1.5)

    text_p1 = """
1. WORKING HOURS AND ATTENDANCE
- Standard business hours are 9:00 AM to 6:00 PM, Monday through Friday (40 hours per week).
- Core collaboration hours are 10:00 AM to 4:00 PM, during which all team members are expected to be available for meetings.
- Attendance must be logged daily through the corporate HR portal or mobile check-in.

2. CASUAL LEAVE ENTITLEMENT
Full-time employees are entitled to 10 Casual Leaves per calendar year, accrued on a pro-rata basis.
- Casual leaves are designed for short personal obligations, family events, and unforeseen emergencies.
- Maximum consecutive days: Employees can avail a maximum of 3 consecutive casual leaves at one time.
- Advance notice: A minimum of 24 hours prior written notice must be submitted to the manager via the portal (except for sudden emergencies).
- Carry-over & Encashment: Unused casual leave cannot be encashed and lapses on December 31st of each calendar year.
"""
    page1.insert_textbox((50, 100, 550, 750), text_p1.strip(), fontsize=10.5, fontname="helv")

    # Page 2
    page2 = doc.new_page()
    page2.insert_text((50, 45), "TAPF CORPORATION | HR-POL-001: Leave and Attendance Policy (Page 2)", fontsize=9, fontname="helv", color=(0.4, 0.4, 0.4))
    page2.draw_line((50, 55), (550, 55), color=(0.7, 0.7, 0.7), width=1.0)

    text_p2 = """
3. SICK LEAVE AND MEDICAL CERTIFICATES
Employees receive 8 days of paid sick leave per calendar year.
- Notification: Employees must notify their supervisor by 9:30 AM on the day of absence.
- Medical Certificate: If sick leave exceeds 2 consecutive business days, a signed medical certificate from a licensed practitioner must be uploaded to the portal upon return.
- Accumulation ceiling: Unused sick leaves can be accumulated up to a maximum lifetime cap of 24 days.

4. MATERNITY AND PATERNITY LEAVE
- Maternity Leave: Eligible female employees who have completed at least 80 days of continuous service are entitled to 26 weeks of fully paid maternity leave for up to two surviving children.
- Paternity Leave: Eligible male employees receive 10 consecutive business days of fully paid paternity leave, which must be availed within 6 months of the child's birth or legal adoption.
"""
    page2.insert_textbox((50, 65, 550, 750), text_p2.strip(), fontsize=10.5, fontname="helv")

    doc.save(pdf_path)
    doc.close()
    print(f"Created: {pdf_path}")
    return pdf_path

def create_security_policy():
    pdf_path = os.path.join(TEST_POLICIES_DIR, "IT-POL-001_IT_Security_and_Remote_Work_Policy.pdf")
    doc = pymupdf.open()

    page = doc.new_page()
    page.insert_text((50, 45), "TAPF CORPORATION | CORPORATE POLICY MANUAL", fontsize=9, fontname="helv", color=(0.4, 0.4, 0.4))
    page.insert_text((50, 65), "IT Security and Remote Work Policy", fontsize=16, fontname="helv", color=(0.1, 0.2, 0.5))
    page.insert_text((50, 82), "Policy Code: IT-POL-001 | Version: 2.0 | Department: Information Technology | Effective: Jan 1, 2024", fontsize=9, fontname="helv", color=(0.3, 0.3, 0.3))
    page.draw_line((50, 90), (550, 90), color=(0.1, 0.5, 0.3), width=1.5)

    text = """
1. HYBRID REMOTE WORK GUIDELINES
- Eligible employees in approved roles may work remotely up to 2 days per week, subject to direct manager approval.
- The remaining 3 days must be worked on-site at the designated corporate office.
- Remote employees must maintain high-speed internet and an environment suitable for confidential communication.

2. PASSWORD COMPLEXITY AND MULTI-FACTOR AUTHENTICATION
- Passwords must be at least 12 characters long and must contain uppercase letters, lowercase letters, numbers, and symbols.
- Expiration: Passwords expire every 90 days and cannot be reused from the previous 4 passwords.
- Multi-Factor Authentication (MFA) is strictly mandatory on all corporate accounts, email, VPN, and single sign-on applications.

3. DATA PROTECTION AND VPN REQUIREMENTS
- Corporate work must strictly be conducted on company-issued laptops with active endpoint encryption.
- Connecting to internal corporate resources while working remotely requires an active GlobalProtect VPN connection at all times.
- Storing corporate confidential information on personal devices, external USB drives, or personal cloud storage accounts is strictly prohibited.
"""
    page.insert_textbox((50, 100, 550, 750), text.strip(), fontsize=10.5, fontname="helv")

    doc.save(pdf_path)
    doc.close()
    print(f"Created: {pdf_path}")
    return pdf_path

def create_travel_policy():
    pdf_path = os.path.join(TEST_POLICIES_DIR, "FIN-POL-001_Travel_and_Expense_Reimbursement_Policy.pdf")
    doc = pymupdf.open()

    page = doc.new_page()
    page.insert_text((50, 45), "TAPF CORPORATION | CORPORATE POLICY MANUAL", fontsize=9, fontname="helv", color=(0.4, 0.4, 0.4))
    page.insert_text((50, 65), "Travel and Expense Reimbursement Policy", fontsize=16, fontname="helv", color=(0.1, 0.2, 0.5))
    page.insert_text((50, 82), "Policy Code: FIN-POL-001 | Version: 1.5 | Department: Finance & Accounting | Effective: Feb 1, 2024", fontsize=9, fontname="helv", color=(0.3, 0.3, 0.3))
    page.draw_line((50, 90), (550, 90), color=(0.6, 0.3, 0.1), width=1.5)

    text = """
1. PRE-APPROVAL AND FLIGHT BOOKING
- All business travel requires written manager pre-approval via the Finance portal at least 7 days before departure.
- Flight Tier: Domestic flights must be booked in Economy Class. Flight bookings should be made at least 14 days in advance to secure optimal commercial fares.

2. PER DIEM AND MEAL ALLOWANCES
- Domestic Travel Per Diem: Employees receive a daily meal allowance of $75 per full travel day ($20 breakfast, $25 lunch, $30 dinner).
- Itemized Receipts: Meal expenses covered under per diem do not require individual food receipts, but boarding passes and hotel lodging folios must be retained.
- Alcohol and personal entertainment are non-reimbursable.

3. EXPENSE REPORT SUBMISSION AND TIMELINES
- Submission Deadline: Expense reports with all supporting invoices must be submitted within 15 business days following return from travel.
- Late submissions exceeding 30 calendar days require Division Vice President authorization.
- Approved claims are reimbursed through direct payroll deposit in the next payroll cycle.
"""
    page.insert_textbox((50, 100, 550, 750), text.strip(), fontsize=10.5, fontname="helv")

    doc.save(pdf_path)
    doc.close()
    print(f"Created: {pdf_path}")
    return pdf_path

def create_privacy_policy():
    pdf_path = os.path.join(TEST_POLICIES_DIR, "PRIV-POL-001_Data_Privacy_and_Protection_Policy.pdf")
    doc = pymupdf.open()

    page = doc.new_page()
    page.insert_text((50, 45), "TAPF CORPORATION | CORPORATE POLICY MANUAL", fontsize=9, fontname="helv", color=(0.4, 0.4, 0.4))
    page.insert_text((50, 65), "Data Privacy and Protection Policy", fontsize=16, fontname="helv", color=(0.1, 0.2, 0.5))
    page.insert_text((50, 82), "Policy Code: PRIV-POL-001 | Version: 2.0 | Department: Legal & Compliance | Effective: Jan 1, 2024", fontsize=9, fontname="helv", color=(0.3, 0.3, 0.3))
    page.draw_line((50, 90), (550, 90), color=(0.5, 0.1, 0.5), width=1.5)

    text = """
1. DATA CLASSIFICATION AND HANDLING TIERS
- All corporate data is categorized into four tiers: Public, Internal, Confidential, and Restricted (PII).
- Personally Identifiable Information (PII) including employee salaries, national ID numbers, medical records, and customer banking details is classified as Restricted.
- Restricted and Confidential data must be encrypted in transit using TLS 1.3 and encrypted at rest using AES-256.

2. PROHIBITED DATA STORAGE AND PUBLIC AI PLATFORMS
- Transferring corporate confidential data, customer records, or proprietary source code to personal cloud storage (Google Drive, Dropbox) or unapproved personal devices is strictly prohibited.
- Entering confidential corporate data, customer PII, or internal contracts into unapproved public generative AI tools or consumer chatbots is a severe violation of company security policy.

3. DATA BREACH NOTIFICATION TIMELINE
- Employees must report any suspected personal data breach, lost corporate device, or unauthorized data disclosure within 1 hour of discovery.
- Breach incidents must be reported immediately to the Data Privacy Officer (DPO) and IT SOC at privacy@tapf.internal.
- The company is legally obligated to assess and notify supervisory regulatory authorities within 72 hours of a confirmed breach.

4. EMPLOYEE AND CUSTOMER PRIVACY RIGHTS
- Employees have the right to request access to and inspect their personal employment data held by the company.
- Requests for data correction, deletion, or portability must be submitted to the HR Compliance desk and will be processed within 30 calendar days.
"""
    page.insert_textbox((50, 100, 550, 750), text.strip(), fontsize=10.5, fontname="helv")

    doc.save(pdf_path)
    doc.close()
    print(f"Created: {pdf_path}")
    return pdf_path

if __name__ == "__main__":
    create_leave_policy()
    create_security_policy()
    create_travel_policy()
    create_privacy_policy()
