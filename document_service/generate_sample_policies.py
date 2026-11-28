"""
Sample Policy Document Generator
Generates realistic, industry-standard policy documents in PDF and DOCX formats.
Used for automated testing, RAG validation, and seeding demonstration policies.
"""

import os
import pymupdf
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sample_policies")
os.makedirs(OUTPUT_DIR, exist_ok=True)

def create_leave_policy_pdf():
    pdf_path = os.path.join(OUTPUT_DIR, "TAPF_Leave_and_Attendance_Policy_v2.1.pdf")
    doc = pymupdf.open()
    
    # Page 1: Overview & Casual Leave
    page1 = doc.new_page()
    page1.insert_text((50, 60), "TAPF CORPORATION - OFFICIAL POLICY MANUAL", fontsize=14, fontname="helv", color=(0.1, 0.2, 0.4))
    page1.insert_text((50, 85), "POLICY: LEAVE AND ATTENDANCE (HR-POL-002)", fontsize=18, fontname="helv", color=(0.0, 0.0, 0.0))
    page1.insert_text((50, 110), "Version: 2.1 | Effective Date: January 1, 2024 | Department: Human Resources", fontsize=10, fontname="helv", color=(0.4, 0.4, 0.4))
    page1.draw_line((50, 120), (550, 120), color=(0.2, 0.4, 0.8), width=1.5)
    
    content_p1 = """
1. OBJECTIVE AND SCOPE
This policy sets forth the guidelines governing employee working hours, attendance tracking, and leave entitlements across all domestic offices of TAPF Corporation. All full-time and probation employees are covered under this policy.

2. WORKING HOURS AND ATTENDANCE
The standard working hours are from 9:30 AM to 6:30 PM (Monday through Friday) with a mandatory 1-hour lunch break. Core working hours during which employees must be available for meetings are 11:00 AM to 5:00 PM. Employees must log their daily attendance via the internal HRMS biometric or mobile application.

3. CASUAL LEAVE (CL) ENTITLEMENT
Every full-time employee is credited with 12 Casual Leaves per calendar year, accrued on a pro-rata basis of 1 day per completed month of service.
- Casual leave is intended for urgent personal affairs or short unforeseen circumstances.
- Employees can take a maximum of 3 consecutive casual leaves at one time.
- Any leave exceeding 3 consecutive days will automatically be treated and deducted as Privilege/Earned Leave.
- Prior approval of at least 24 hours is required from the reporting manager, except in genuine emergencies.
- Casual leave cannot be encashed or carried forward to the following calendar year; unused CL lapses on December 31st.
"""
    page1.insert_textbox((50, 130, 550, 750), content_p1.strip(), fontsize=10.5, fontname="helv")

    # Page 2: Sick Leave, Maternity & Paternity Leave
    page2 = doc.new_page()
    page2.insert_text((50, 60), "TAPF CORPORATION - LEAVE AND ATTENDANCE (HR-POL-002 v2.1) - PAGE 2", fontsize=10, fontname="helv", color=(0.4, 0.4, 0.4))
    page2.draw_line((50, 75), (550, 75), color=(0.8, 0.8, 0.8), width=1.0)

    content_p2 = """
4. SICK LEAVE (SL) ENTITLEMENT
Full-time employees receive 10 Sick Leaves per calendar year credited on January 1st.
- Sick leave may be claimed for personal medical illness, injury, or medical appointments.
- For sick leave of 3 or more consecutive business days, the employee MUST submit a valid medical certificate issued by a registered medical practitioner to the HR department upon resuming duty.
- Unused sick leaves can be accumulated up to a lifetime ceiling of 30 days. Accumulated sick leave cannot be encashed upon resignation or termination.

5. MATERNITY AND PATERNITY LEAVE
- Maternity Leave: Female employees who have completed at least 80 days of continuous service with TAPF in the 12 months immediately preceding their expected delivery date are entitled to 26 weeks (182 calendar days) of fully paid maternity leave for up to two surviving children. For a third child, entitlement is 12 weeks.
- Paternity Leave: Male employees are entitled to 10 consecutive working days of fully paid paternity leave to support their spouse and newborn child. Paternity leave must be availed within 6 months from the date of the child's birth.

6. BEREAVEMENT LEAVE
Employees are eligible for up to 5 days of paid bereavement leave in the unfortunate event of the demise of an immediate family member (spouse, child, parent, sibling, or parent-in-law).
"""
    page2.insert_textbox((50, 90, 550, 750), content_p2.strip(), fontsize=10.5, fontname="helv")

    doc.save(pdf_path)
    doc.close()
    return pdf_path

def create_wfh_policy_docx():
    docx_path = os.path.join(OUTPUT_DIR, "TAPF_Work_From_Home_Policy_v1.3.docx")
    doc = docx.Document()

    # Title
    title = doc.add_paragraph()
    run = title.add_run("TAPF CORPORATION - WORK FROM HOME & HYBRID WORK POLICY")
    run.font.name = "Arial"
    run.font.size = Pt(16)
    run.font.bold = True
    run.font.color.rgb = RGBColor(0x1E, 0x3A, 0x8A)

    doc.add_paragraph("Policy Code: HR-POL-005 | Version: 1.3 | Effective Date: March 15, 2024")
    doc.add_paragraph("Department: People Operations & IT Infrastructure")
    doc.add_paragraph("-" * 65)

    doc.add_heading("1. Purpose and Hybrid Model", level=1)
    doc.add_paragraph(
        "TAPF Corporation operates under a flexible 3-2 hybrid model. Employees are expected to work from "
        "their designated base office 3 days a week (typically Tuesday, Wednesday, Thursday) and may work remotely "
        "up to 2 days a week (Monday and Friday) with manager concurrence."
    )

    doc.add_heading("2. Remote Work Eligibility", level=1)
    doc.add_paragraph(
        "Employees who have completed their 3-month probation period and are in good performance standing "
        "are eligible for hybrid and remote work benefits. Roles requiring physical presence (such as IT hardware "
        "support and facilities operations) are subject to alternate schedules determined by their department heads."
    )

    doc.add_heading("3. Home Office Equipment and Internet Subsidy", level=1)
    doc.add_paragraph(
        "To support ergonomic and productive remote working, TAPF provides:"
    )
    doc.add_paragraph("- A one-time Home Office Setup Reimbursement of up to $300 (or local equivalent) for ergonomic chairs or external monitors.")
    doc.add_paragraph("- A recurring monthly high-speed broadband stipend of $50 credited directly through monthly payroll.")

    doc.add_heading("4. Security and Data Protection while Remote", level=1)
    doc.add_paragraph(
        "Employees working remotely must adhere to the following mandatory security rules:\n"
        "1. All corporate network access must occur through the company GlobalProtect VPN.\n"
        "2. Work must strictly be conducted on company-issued laptops. Personal devices (BYOD) cannot be used for client deliverables or customer data.\n"
        "3. Screen locking: Screens must lock after 3 minutes of inactivity.\n"
        "4. Working from public Wi-Fi without VPN encryption is strictly prohibited."
    )

    doc.save(docx_path)
    return docx_path

def create_it_security_policy_pdf():
    pdf_path = os.path.join(OUTPUT_DIR, "TAPF_IT_Security_and_Acceptable_Use_Policy_v3.0.pdf")
    doc = pymupdf.open()
    page = doc.new_page()

    page.insert_text((50, 60), "TAPF CORPORATION - INFORMATION TECHNOLOGY MANUAL", fontsize=14, fontname="helv", color=(0.1, 0.2, 0.4))
    page.insert_text((50, 85), "POLICY: IT SECURITY & ACCEPTABLE USE (IT-POL-001)", fontsize=18, fontname="helv", color=(0.0, 0.0, 0.0))
    page.insert_text((50, 110), "Version: 3.0 | Effective Date: February 1, 2024 | Department: Information Security", fontsize=10, fontname="helv", color=(0.4, 0.4, 0.4))
    page.draw_line((50, 120), (550, 120), color=(0.8, 0.2, 0.2), width=1.5)

    content = """
1. PASSWORD POLICY AND MULTI-FACTOR AUTHENTICATION (MFA)
- Passwords must be at least 14 characters in length and include uppercase, lowercase, numbers, and symbols.
- Passwords expire every 90 days and cannot match the previous 5 passwords.
- Multi-Factor Authentication (MFA) is strictly mandatory for all corporate accounts, Google Workspace, GitHub, and cloud consoles via company-approved authenticator apps. SMS-based 2FA is prohibited for privileged access.

2. SOFTWARE INSTALLATION AND PRIVILEGE MANAGEMENT
- Employees are granted standard non-administrative local accounts on corporate laptops.
- Installing unapproved third-party software, peer-to-peer applications, or games is strictly prohibited.
- Requests for developer tools or software licenses must be submitted through the IT Helpdesk Portal and require IT Director sign-off.

3. DATA CLASSIFICATION AND CONFIDENTIALITY
Corporate data is classified into three tiers:
- Public: Freely shareable marketing materials.
- Internal: Standard internal operations, policies, and directory listings.
- Restricted / Confidential: Customer PII, financial statements, source code, and employee records.
Confidential data must never be transferred to personal cloud storage (Google Drive, Dropbox) or unapproved AI platforms.

4. INCIDENT REPORTING
Any suspected security breach, phishing email, lost laptop, or unauthorized access must be reported immediately (within 1 hour) to the Security Operations Center via email at soc@tapf.internal or the hotline at ext. 4444.
"""
    page.insert_textbox((50, 130, 550, 750), content.strip(), fontsize=10.5, fontname="helv")
    doc.save(pdf_path)
    doc.close()
    return pdf_path

def create_travel_policy_pdf():
    pdf_path = os.path.join(OUTPUT_DIR, "TAPF_Travel_and_Reimbursement_Policy_v2.0.pdf")
    doc = pymupdf.open()
    page = doc.new_page()

    page.insert_text((50, 60), "TAPF CORPORATION - FINANCE POLICIES", fontsize=14, fontname="helv", color=(0.1, 0.2, 0.4))
    page.insert_text((50, 85), "POLICY: TRAVEL AND REIMBURSEMENT (FIN-POL-003)", fontsize=18, fontname="helv", color=(0.0, 0.0, 0.0))
    page.insert_text((50, 110), "Version: 2.0 | Effective Date: January 15, 2024 | Department: Finance & Accounting", fontsize=10, fontname="helv", color=(0.4, 0.4, 0.4))
    page.draw_line((50, 120), (550, 120), color=(0.2, 0.6, 0.2), width=1.5)

    content = """
1. BUSINESS TRAVEL AUTHORIZATION
All business travel (domestic and international) must be pre-approved in writing by the Department Head at least 7 days prior to domestic travel and 21 days prior to international travel.

2. FLIGHT AND HOTEL BOOKING TIERS
- Domestic Flights: Economy class is mandatory for all domestic flights under 5 hours.
- International Flights: Business class is permissible only for flights exceeding 8 continuous hours of travel with prior Vice President approval.
- Hotel Accommodations: Standard business hotels up to $150/night for Tier 1 metropolitan cities and $100/night for other locations. Bookings must be processed through the corporate travel desk.

3. DAILY MEAL ALLOWANCE (PER DIEM)
Employees traveling on official duty are entitled to a daily food and incidentals allowance:
- Domestic Metro Cities: $60 per diem (receipts not required for small incidentals under $10, but itemized meal bills required).
- Domestic Non-Metro Cities: $45 per diem.
- International Travel: $90 per diem.
Alcoholic beverages are non-reimbursable under company policy.

4. REIMBURSEMENT SUBMISSION TIMELINES
All expense reports must be submitted through the Finance ERP system within 15 calendar days of the completion of travel, accompanied by valid GST/tax invoices. Claims submitted after 30 days will be rejected unless an exceptional waiver is granted by the Chief Financial Officer.
"""
    page.insert_textbox((50, 130, 550, 750), content.strip(), fontsize=10.5, fontname="helv")
    doc.save(pdf_path)
    doc.close()
    return pdf_path

def create_exit_policy_pdf():
    pdf_path = os.path.join(OUTPUT_DIR, "TAPF_Employee_Exit_and_Separation_Procedure_v1.0.pdf")
    doc = pymupdf.open()
    page = doc.new_page()

    page.insert_text((50, 60), "TAPF CORPORATION - HUMAN RESOURCES PROCEDURE", fontsize=14, fontname="helv", color=(0.1, 0.2, 0.4))
    page.insert_text((50, 85), "POLICY: EMPLOYEE SEPARATION & EXIT (HR-POL-009)", fontsize=18, fontname="helv", color=(0.0, 0.0, 0.0))
    page.insert_text((50, 110), "Version: 1.0 | Effective Date: January 1, 2024 | Department: Human Resources", fontsize=10, fontname="helv", color=(0.4, 0.4, 0.4))
    page.draw_line((50, 120), (550, 120), color=(0.5, 0.2, 0.5), width=1.5)

    content = """
1. RESIGNATION AND NOTICE PERIOD
- Regular full-time confirmed employees must serve a mandatory 60-day (2-month) notice period upon submitting formal written resignation via the HR portal.
- Employees currently in their probation period are required to serve a 30-day notice period.
- Buyout of notice period is strictly at the discretion of management and requires Head of Department approval.

2. HANDOVER AND ASSET RETURN
- Before the Last Working Day (LWD), the employee must complete knowledge transfer documentation signed off by their manager.
- All company assets, including laptop, access badge, monitors, corporate credit cards, and company tokens, must be returned to the IT and Admin departments at least 2 days prior to LWD.

3. FULL AND FINAL SETTLEMENT (FNF)
- The Full and Final settlement (including encashment of eligible accumulated privilege leaves, unpaid salary, and statutory deductions) will be processed within 30 to 45 calendar days following the Last Working Day.
- Relieving letter and service certificate will be issued within 7 days of successful FNF clearance.
"""
    page.insert_textbox((50, 130, 550, 750), content.strip(), fontsize=10.5, fontname="helv")
    doc.save(pdf_path)
    doc.close()
    return pdf_path

if __name__ == "__main__":
    p1 = create_leave_policy_pdf()
    p2 = create_wfh_policy_docx()
    p3 = create_it_security_policy_pdf()
    p4 = create_travel_policy_pdf()
    p5 = create_exit_policy_pdf()
    print("Generated sample policies:")
    for p in [p1, p2, p3, p4, p5]:
        print(f" - {p}")
